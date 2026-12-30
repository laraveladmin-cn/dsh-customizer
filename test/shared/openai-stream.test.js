import test from 'node:test'
import assert from 'node:assert/strict'

import { createSseParser } from '../../src/shared/sse.js'
import { OpenAiStreamMapper, mapOpenAiUsage } from '../../src/shared/openai-stream.js'
import { buildOpenAiChatRequest, chatCompletionsUrl } from '../../src/shared/openai-request.js'

test('SSE parser handles split chunks, CRLF, comments, multiline data and flush', () => {
  const events = []
  const parser = createSseParser((event) => events.push(event))
  parser.push(': comment\r\nevent: message\r\ndata: hel')
  parser.push('lo\r\ndata: world\r\n\r\ndata: [DONE]\n\n')
  parser.end()
  assert.deepEqual(events, [
    { event: 'message', data: 'hello\nworld' },
    { event: 'message', data: '[DONE]' },
  ])
  const flushed = []
  const second = createSseParser((event) => flushed.push(event))
  second.push('data: tail')
  second.end()
  assert.deepEqual(flushed, [{ event: 'message', data: 'tail' }])
})

test('OpenAI stream mapper emits reasoning, text, tool calls, usage and terminal finish', () => {
  const mapper = new OpenAiStreamMapper()
  const chunks = []
  chunks.push(...mapper.push({ choices: [{ delta: { reasoning_content: 'think ' } }] }))
  chunks.push(...mapper.push({ choices: [{ delta: { content: 'Hel' } }] }))
  chunks.push(...mapper.push({ choices: [{ delta: { content: 'lo' } }] }))
  chunks.push(...mapper.push({
    choices: [{
      delta: {
        tool_calls: [{ index: 0, id: 'call_1', function: { name: 'search', arguments: '{"q":' } }],
      },
    }],
  }))
  chunks.push(...mapper.push({
    choices: [{
      delta: { tool_calls: [{ index: 0, function: { arguments: '"x"}' } }] },
      finish_reason: 'tool_calls',
    }],
  }))
  chunks.push(...mapper.push({
    choices: [],
    usage: {
      prompt_tokens: 10,
      completion_tokens: 5,
      total_tokens: 15,
      prompt_tokens_details: { cached_tokens: 2 },
      completion_tokens_details: { reasoning_tokens: 1 },
    },
  }))
  chunks.push(...mapper.end())

  const types = chunks.map((chunk) => chunk.type)
  assert.equal(types[0], 'block-start')
  assert.equal(types.at(-1), 'finish')
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'tool-calls' } })
  const text = chunks.filter((c) => c.type === 'text-delta').map((c) => c.text).join('')
  assert.equal(text, 'Hello')
  const reasoning = chunks.filter((c) => c.type === 'reasoning-delta').map((c) => c.text).join('')
  assert.equal(reasoning, 'think ')
  const starts = chunks.filter((c) => c.type === 'block-start')
  assert.equal(starts.length, 3)
  const ends = chunks.filter((c) => c.type === 'block-end')
  assert.deepEqual(ends[2].block, {
    type: 'tool-call',
    id: 'call_1',
    name: 'search',
    arguments: '{"q":"x"}',
  })
  const usage = chunks.find((c) => c.type === 'usage')
  assert.deepEqual(usage.usage, {
    inputTokens: 8,
    outputTokens: 5,
    totalTokens: 15,
    cacheReadTokens: 2,
    reasoningTokens: 1,
  })
  // terminal chunks must be emitted only once
  assert.deepEqual(mapper.end(), [])
})

test('OpenAI stream mapper classifies malformed payloads, provider errors and aborts', () => {
  const malformed = new OpenAiStreamMapper()
  assert.deepEqual(malformed.push('bad'), [])
  const malformedTerminal = malformed.end()
  assert.equal(malformedTerminal[0].reason.kind, 'error')
  assert.equal(malformedTerminal[0].reason.failure.code, 'MALFORMED_RESPONSE')
  assert.equal(malformed.end().length, 0)

  const auth = new OpenAiStreamMapper()
  auth.push({ error: { code: 'invalid_api_key', message: 'nope' } })
  assert.equal(auth.end()[0].reason.failure.code, 'AUTH')

  const aborted = new OpenAiStreamMapper()
  aborted.push({ choices: [{ delta: { content: 'partial' } }] })
  const terminal = aborted.end({ aborted: true })
  assert.deepEqual(terminal, [{
    type: 'finish',
    reason: { kind: 'aborted', failure: { code: 'ABORTED', message: 'Request aborted' } },
  }])

  const stopped = new OpenAiStreamMapper()
  stopped.push({ choices: [{ delta: { content: 'x' }, finish_reason: 'length' }] })
  assert.deepEqual(stopped.end().at(-1), { type: 'finish', reason: { kind: 'max-tokens' } })

  const filtered = new OpenAiStreamMapper()
  filtered.push({ choices: [{ delta: {}, finish_reason: 'content_filter' }] })
  assert.equal(filtered.end().at(-1).reason.failure.code, 'CONTENT_REFUSED')

  assert.deepEqual(mapOpenAiUsage({ prompt_tokens: 3, completion_tokens: 4 }), {
    inputTokens: 3,
    outputTokens: 4,
  })
  assert.equal(mapOpenAiUsage(null), null)
})

test('OpenAI chat request maps system, user, assistant tool calls, tool results and tools', () => {
  const body = buildOpenAiChatRequest({
    model: 'system-chat',
    system: 'be helpful',
    messages: [
      { role: 'system', content: [{ type: 'text', text: 'existing system' }] },
      { role: 'developer', content: [{ type: 'text', text: 'developer note' }] },
      { role: 'user', content: [{ type: 'text', text: 'hi' }, { type: 'text', text: ' there' }] },
      {
        role: 'assistant',
        content: [
          { type: 'reasoning', text: 'ignored reasoning' },
          { type: 'text', text: 'calling tool' },
          { type: 'tool-call', id: 'call_1', name: 'search', arguments: '{}' },
        ],
      },
      { role: 'tool', toolCallId: 'call_1', content: [{ type: 'text', text: 'result' }] },
    ],
    tools: [{ name: 'search', description: 'search things', parameters: { type: 'object' } }],
    temperature: 0.2,
    maxTokens: 256,
    stop: ['END'],
  })
  assert.equal(body.model, 'system-chat')
  assert.equal(body.stream, true)
  assert.deepEqual(body.stream_options, { include_usage: true })
  assert.equal(body.temperature, 0.2)
  assert.equal(body.max_tokens, 256)
  assert.deepEqual(body.stop, ['END'])
  assert.deepEqual(body.messages[0], { role: 'system', content: 'be helpful' })
  assert.deepEqual(body.messages[1], { role: 'system', content: 'existing system' })
  assert.deepEqual(body.messages[2], { role: 'system', content: 'developer note' })
  assert.deepEqual(body.messages[3], { role: 'user', content: 'hi there' })
  assert.deepEqual(body.messages[4], {
    role: 'assistant',
    content: 'calling tool',
    tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'search', arguments: '{}' } }],
  })
  assert.deepEqual(body.messages[5], { role: 'tool', tool_call_id: 'call_1', content: 'result' })
  assert.deepEqual(body.tools, [{
    type: 'function',
    function: { name: 'search', description: 'search things', parameters: { type: 'object' } },
  }])
  assert.equal(chatCompletionsUrl('https://model.example.com/v1/'), 'https://model.example.com/v1/chat/completions')
  assert.equal('tools' in buildOpenAiChatRequest({ model: 'm', messages: [] }), false)
})

test('DeepSeek OpenAI-compatible requests carry thinking controls and reasoning history', () => {
  const messages = [
    {
      role: 'assistant',
      content: [
        { type: 'reasoning', text: 'think first' },
        { type: 'text', text: 'calling' },
        { type: 'tool-call', id: 'call_1', name: 'search', arguments: '{}' },
      ],
    },
    { role: 'tool', toolCallId: 'call_1', content: [{ type: 'text', text: 'done' }] },
  ]
  const high = buildOpenAiChatRequest({
    model: 'deepseek-flash',
    messages,
    tools: [{ name: 'search', parameters: { type: 'object' } }],
    reasoningEffort: 'high',
    includeReasoningContent: true,
  })
  assert.deepEqual(high.thinking, { type: 'enabled' })
  assert.equal(high.reasoning_effort, 'high')
  assert.equal(high.messages[0].reasoning_content, 'think first')

  const low = buildOpenAiChatRequest({ model: 'deepseek-flash', reasoningEffort: 'low' })
  assert.deepEqual(low.thinking, { type: 'enabled' })
  assert.equal(low.reasoning_effort, 'low')

  const max = buildOpenAiChatRequest({ model: 'deepseek-flash', reasoningEffort: 'max' })
  assert.deepEqual(max.thinking, { type: 'enabled' })
  assert.equal(max.reasoning_effort, 'max')

  const off = buildOpenAiChatRequest({ model: 'deepseek-flash', reasoningEffort: 'off' })
  assert.deepEqual(off.thinking, { type: 'disabled' })
  assert.equal('reasoning_effort' in off, false)
})

test('OpenAI chat requests map retained and offloaded images into supported content parts', () => {
  const attachment = {
    attachmentId: 'sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    mediaType: 'image/png',
    bytes: 3,
    width: 640,
    height: 480,
    name: 'shot.png',
  }
  const dataUrl = 'data:image/png;base64,AQID'
  const imageUrls = new Map([[attachment.attachmentId, dataUrl]])
  const body = buildOpenAiChatRequest({
    model: 'deepseek-flash',
    imageUrls,
    messages: [
      { role: 'system', content: [{ type: 'text', text: 'sys' }, { type: 'image', attachment }] },
      { role: 'user', content: [{ type: 'text', text: 'see' }, { type: 'image', attachment }] },
      { role: 'tool', toolCallId: 'call_1', content: [{ type: 'image', attachment }, { type: 'text', text: 'result' }] },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'old ' },
          { type: 'image', attachment, offloaded: true },
          { type: 'text', text: ' end' },
        ],
      },
    ],
  })
  assert.deepEqual(body.messages[0].content, [
    { type: 'text', text: 'sys' },
    { type: 'image_url', image_url: { url: dataUrl } },
  ])
  assert.deepEqual(body.messages[1].content, [
    { type: 'text', text: 'see' },
    { type: 'image_url', image_url: { url: dataUrl } },
  ])
  assert.deepEqual(body.messages[2], {
    role: 'tool',
    tool_call_id: 'call_1',
    content: [
      { type: 'image_url', image_url: { url: dataUrl } },
      { type: 'text', text: 'result' },
    ],
  })
  assert.equal(typeof body.messages[3].content, 'string')
  assert.match(body.messages[3].content, /^old \[image omitted to fit request image limits; "shot\.png" \(sha256:01234567/)
  assert.match(body.messages[3].content, / end$/)

  assert.throws(
    () => buildOpenAiChatRequest({
      model: 'deepseek-flash',
      messages: [{ role: 'user', content: [{ type: 'image', attachment }] }],
    }),
    /missing from the prepared request/,
  )
  assert.throws(
    () => buildOpenAiChatRequest({
      model: 'deepseek-flash',
      imageUrls,
      messages: [{ role: 'assistant', content: [{ type: 'image', attachment }] }],
    }),
    /assistant messages/,
  )
})
