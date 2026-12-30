import test from 'node:test'
import assert from 'node:assert/strict'

import { validateEntitlements } from '../../src/shared/entitlements.js'
import { OpenAiCompletionsAdapter, } from '../../src/host/model/openai-completions.js'
import { createModelRuntime, modelRouteName } from '../../src/host/model/model-runtime.js'
import { createCredentialStore } from '../../src/host/auth/credential-store.js'
import {
  FakeCredentials,
  FakeDefaultModel,
  FakeLlm,
} from '../helpers/account-fakes.js'
import {
  baseEntitlements,
  SYSTEM_SERVICE_URL,
  SYSTEM_TRUSTED_ORIGINS,
} from '../helpers/entitlements.js'

function snapshotWith(mutate = () => {}) {
  const raw = baseEntitlements()
  mutate(raw)
  const validated = validateEntitlements(raw, {
    serviceUrl: SYSTEM_SERVICE_URL,
    trustedOrigins: SYSTEM_TRUSTED_ORIGINS,
  })
  assert.equal(validated.ok, true, JSON.stringify(validated))
  return validated.snapshot
}

function deepSeekSnapshot() {
  return snapshotWith((raw) => {
    raw.model.provider = 'deepseek'
    raw.model.displayName = { default: 'HyperfAdmin' }
    raw.model.baseUrl = 'https://api.deepseek.com'
    raw.model.defaultModel = 'deepseek-flash'
    raw.model.models = [
      {
        id: 'deepseek-flash',
        displayName: { default: 'DeepSeek-V4.1-Flash' },
        contextWindow: 1048576,
        maxTokens: 393216,
      },
      {
        id: 'deepseek-v4-pro',
        displayName: { default: 'DeepSeek-V4-Pro' },
        contextWindow: 1048576,
        maxTokens: 393216,
      },
    ]
  })
}

function sseResponse(chunks, status = 200) {
  const encoder = new TextEncoder()
  return new Response(new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  }), {
    status,
    headers: { 'content-type': 'text/event-stream' },
  })
}

async function collect(iterable) {
  const chunks = []
  for await (const chunk of iterable) chunks.push(chunk)
  return chunks
}

test('OpenAI completions adapter streams text/reasoning/tool calls/usage from credential token', async () => {
  let record = { generationId: 'gen-1', token: 'model-secret', expiresAt: '2030-01-01T00:00:00Z' }
  const requests = []
  const fetchImpl = async (url, init) => {
    requests.push({ url, init })
    return sseResponse([
      'data: {"choices":[{"delta":{"reasoning_content":"think "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo"}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","function":{"name":"search","arguments":"{\\"q\\":"}}]}}]}\n\n',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"x\\"}"}}]},"finish_reason":"tool_calls"}]}\n\n',
      'data: {"choices":[],"usage":{"prompt_tokens":10,"completion_tokens":5,"total_tokens":15}}\n\n',
      'data: [DONE]\n\n',
    ])
  }
  const adapter = new OpenAiCompletionsAdapter({
    routeName: 'dsh-customizer-customer-system',
    snapshot: snapshotWith().model,
    generationId: 'gen-1',
    readModelRecord: async () => record,
    fetchImpl,
  })
  assert.deepEqual(await adapter.listModels(), [
    {
      provider: 'dsh-customizer-customer-system',
      id: 'system-chat',
      name: '客户通对话',
      badge: { text: '1214', tone: 'info' },
      inputModalities: ['text'],
    },
    { provider: 'dsh-customizer-customer-system', id: 'system-fast', name: 'system-fast', inputModalities: ['text'] },
  ])
  const resolved = await adapter.resolveModel('dsh-customizer-customer-system', 'system-chat')
  assert.equal(resolved.provider, 'dsh-customizer-customer-system')
  assert.equal(resolved.id, 'system-chat')
  assert.equal(resolved.reasoning, undefined)
  assert.deepEqual(resolved.context, { contextWindow: 128000 })
  assert.equal(resolved.defaultMaxTokens, 8192)
  const prepared = await adapter.prepareCall('dsh-customizer-customer-system', 'system-chat')
  assert.equal(prepared.model.id, 'system-chat')

  const chunks = await collect(prepared.stream({
    provider: 'dsh-customizer-customer-system',
    model: 'system-chat',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
    tools: [{ name: 'search', description: 'search', parameters: { type: 'object' } }],
    maxTokens: 128,
  }))
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, 'https://model.example.com/v1/chat/completions')
  assert.equal(requests[0].init.method, 'POST')
  assert.equal(requests[0].init.headers.authorization, 'Bearer model-secret')
  assert.match(requests[0].init.headers['user-agent'], /deepseek-harness/)
  const body = JSON.parse(requests[0].init.body)
  assert.equal(body.model, 'system-chat')
  assert.equal(body.stream, true)
  assert.equal(body.max_tokens, 128)
  assert.equal(body.thinking, undefined)
  assert.equal(body.reasoning_effort, undefined)
  assert.equal(body.tools[0].function.name, 'search')
  assert.equal(chunks.filter((c) => c.type === 'text-delta').map((c) => c.text).join(''), 'Hello')
  assert.equal(chunks.filter((c) => c.type === 'reasoning-delta').map((c) => c.text).join(''), 'think ')
  const toolEnd = chunks.find((c) => c.type === 'block-end' && c.block.type === 'tool-call')
  assert.deepEqual(toolEnd.block, {
    type: 'tool-call',
    id: 'call_1',
    name: 'search',
    arguments: '{"q":"x"}',
  })
  assert.deepEqual(chunks.find((c) => c.type === 'usage').usage, {
    inputTokens: 10,
    outputTokens: 5,
    totalTokens: 15,
  })
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'tool-calls' } })

  // Rotation or logout invalidates the old generation before any HTTP request.
  const before = requests.length
  record = { generationId: 'gen-2', token: 'new-token', expiresAt: '2030-01-01T00:00:00Z' }
  const stale = await collect(adapter.stream({
    model: 'system-chat',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  }))
  assert.equal(requests.length, before)
  assert.equal(stale[0].reason.failure.code, 'MISSING_CREDENTIAL')
})

test('DeepSeek models advertise official reasoning levels and send thinking controls', async () => {
  const requests = []
  const adapter = new OpenAiCompletionsAdapter({
    routeName: 'dsh-customizer-deepseek',
    snapshot: {
      provider: 'deepseek',
      displayName: { default: 'HyperfAdmin' },
      protocol: 'openai-completions',
      baseUrl: 'https://api.deepseek.com',
      defaultModel: 'deepseek-flash',
      models: [
        {
          id: 'deepseek-flash',
          displayName: 'DeepSeek-V4.1-Flash',
          badge: { text: '1214', tone: 'info' },
          contextWindow: 1000000,
          maxTokens: 384000,
        },
      ],
    },
    generationId: 'gen-1',
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret', expiresAt: '2030-01-01T00:00:00Z' }),
    fetchImpl: async (url, init) => {
      requests.push({ url, init })
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ])
    },
  })

  const resolved = await adapter.resolveModel('dsh-customizer-deepseek', 'deepseek-flash')
  assert.deepEqual(resolved.reasoning, {
    efforts: [
      { id: 'low', name: 'Low', description: 'Prefer for routine or latency-sensitive tasks.' },
      { id: 'high', name: 'High', description: 'The default balance for most tasks.' },
      { id: 'max', name: 'Max', description: 'Reserve for the hardest quality-first tasks.' },
    ],
    defaultEffort: 'high',
  })

  const messages = [
    { role: 'user', content: [{ type: 'text', text: 'hi' }] },
    {
      role: 'assistant',
      content: [
        { type: 'reasoning', text: 'check the tool first' },
        { type: 'text', text: 'calling search' },
        { type: 'tool-call', id: 'call_1', name: 'search', arguments: '{}' },
      ],
    },
    { role: 'tool', toolCallId: 'call_1', content: [{ type: 'text', text: 'result' }] },
  ]
  const tools = [{ name: 'search', description: 'search things', parameters: { type: 'object' } }]
  for (const [requested, expectedEffort] of [[undefined, 'high'], ['low', 'low'], ['high', 'high'], ['max', 'max']]) {
    requests.length = 0
    await collect(adapter.stream({
      model: 'deepseek-flash',
      messages,
      tools,
      ...(requested === undefined ? {} : { reasoningEffort: requested }),
    }))
    assert.equal(requests.length, 1)
    const body = JSON.parse(requests[0].init.body)
    assert.deepEqual(body.thinking, { type: 'enabled' })
    assert.equal(body.reasoning_effort, expectedEffort)
    assert.equal(body.messages[1].reasoning_content, 'check the tool first')
  }
})

test('DeepSeek Flash advertises image input and sends normalized images to the official API', async () => {
  const requests = []
  const reads = []
  const attachment = {
    attachmentId: 'sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    mediaType: 'image/png',
    bytes: 4,
    width: 8192,
    height: 4096,
    name: 'shot.png',
  }
  const adapter = new OpenAiCompletionsAdapter({
    routeName: 'dsh-customizer-deepseek',
    snapshot: deepSeekSnapshot().model,
    generationId: 'gen-1',
    readModelRecord: async () => ({
      generationId: 'gen-1',
      token: 'secret',
      expiresAt: '2030-01-01T00:00:00Z',
    }),
    getAttachments: () => ({
      async readImageRequest(ref, target) {
        reads.push({ ref, target })
        return {
          attachment: ref,
          mediaType: 'image/png',
          data: new Uint8Array([1, 2, 3]),
          bytes: 3,
          width: target.width,
          height: target.height,
        }
      },
    }),
    fetchImpl: async (url, init) => {
      requests.push({ url, init })
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ])
    },
  })

  assert.deepEqual(
    (await adapter.listModels()).map(({ id, inputModalities }) => ({ id, inputModalities })),
    [
      { id: 'deepseek-flash', inputModalities: ['text', 'image'] },
      { id: 'deepseek-v4-pro', inputModalities: ['text'] },
    ],
  )
  const resolved = await adapter.resolveModel('dsh-customizer-deepseek', 'deepseek-flash')
  assert.deepEqual(resolved.inputModalities, ['text', 'image'])
  assert.deepEqual(
    (await adapter.resolveModel('dsh-customizer-deepseek', 'deepseek-v4-pro')).inputModalities,
    ['text'],
  )
  const route = 'dsh-customizer-deepseek'
  const pricing = adapter.imageRequestPricing(route, 'deepseek-flash')
  const prices = pricing.priceImages([
    { type: 'image', attachment },
    { type: 'image', attachment, offloaded: true },
  ])
  assert.ok(prices[0].visualTokens > 0 && prices[0].visualTokens <= 1024)
  assert.equal(prices[0].text, '')
  assert.equal(prices[1].visualTokens, 0)
  assert.match(prices[1].text, /^\[image omitted to fit request image limits; "shot\.png"/)
  assert.match(
    adapter.imageRequestPricing(route, 'deepseek-v4-pro').priceImages([{ type: 'image', attachment }])[0].text,
    /accepts text only/,
  )
  assert.equal(adapter.imageRequestPricing(route, 'missing-model'), undefined)

  const chunks = await collect(adapter.stream({
    model: 'deepseek-flash',
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: 'look' }, { type: 'image', attachment }],
      },
      { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
      {
        role: 'tool',
        toolCallId: 'call_1',
        content: [{ type: 'image', attachment }, { type: 'text', text: 'result' }],
      },
      { role: 'user', content: [{ type: 'image', attachment, offloaded: true }] },
    ],
  }))
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(reads.length, 1)
  assert.deepEqual(reads[0].target, {
    width: 4096,
    height: 2048,
    maxImageBytes: 32 * 1024 * 1024,
    imageTargetBytes: 2 * 1024 * 1024,
  })
  assert.equal(requests.length, 1)
  assert.equal(requests[0].url, 'https://api.deepseek.com/chat/completions')
  const body = JSON.parse(requests[0].init.body)
  assert.equal(body.model, 'deepseek-flash')
  assert.deepEqual(body.messages[0].content, [
    { type: 'text', text: 'look' },
    { type: 'image_url', image_url: { url: 'data:image/png;base64,AQID' } },
  ])
  assert.deepEqual(body.messages[2].content, [
    { type: 'image_url', image_url: { url: 'data:image/png;base64,AQID' } },
    { type: 'text', text: 'result' },
  ])
  assert.equal(typeof body.messages[3].content, 'string')
  assert.match(body.messages[3].content, /image omitted to fit request image limits/)
})

test('image requests fail cleanly without a vision model or attachment service', async () => {
  const attachment = {
    attachmentId: 'sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    mediaType: 'image/jpeg',
    bytes: 4,
    width: 100,
    height: 100,
  }
  let fetchCount = 0
  const make = (options = {}) => new OpenAiCompletionsAdapter({
    routeName: 'dsh-customizer-deepseek',
    snapshot: deepSeekSnapshot().model,
    generationId: 'gen-1',
    readModelRecord: async () => ({
      generationId: 'gen-1',
      token: 'secret',
      expiresAt: '2030-01-01T00:00:00Z',
    }),
    fetchImpl: async () => {
      fetchCount += 1
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ])
    },
    ...options,
  })
  const imageMessage = [{ role: 'user', content: [{ type: 'image', attachment }] }]

  const missing = await collect(make().stream({ model: 'deepseek-flash', messages: imageMessage }))
  assert.equal(missing[0].reason.kind, 'error')
  assert.equal(missing[0].reason.failure.code, 'INVALID_REQUEST')
  assert.equal(fetchCount, 0)

  const textOnly = await collect(make().stream({ model: 'deepseek-v4-pro', messages: imageMessage }))
  assert.equal(textOnly[0].reason.failure.code, 'INVALID_REQUEST')
  assert.equal(fetchCount, 0)

  const assistant = await collect(make({
    getAttachments: () => ({ readImageRequest: async () => { throw new Error('must not read') } }),
  }).stream({
    model: 'deepseek-flash',
    messages: [{ role: 'assistant', content: [{ type: 'image', attachment }] }],
  }))
  assert.equal(assistant[0].reason.failure.code, 'INVALID_REQUEST')
  assert.equal(fetchCount, 0)

  const offloaded = await collect(make().stream({
    model: 'deepseek-flash',
    messages: [{ role: 'user', content: [{ type: 'image', attachment, offloaded: true }] }],
  }))
  assert.equal(offloaded.at(-1).type, 'finish')
  assert.equal(fetchCount, 1)
})

test('OpenAI completions adapter maps HTTP errors, malformed streams, expiry and cancellation', async () => {
  const base = {
    routeName: 'dsh-customizer-customer-system',
    snapshot: snapshotWith().model,
    generationId: 'gen-1',
  }
  let called = 0
  const auth = new OpenAiCompletionsAdapter({
    ...base,
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret', expiresAt: '2030-01-01T00:00:00Z' }),
    fetchImpl: async () => { called++; return new Response('', { status: 401 }) },
  })
  const unauthorized = await collect(auth.stream({ model: 'system-chat', messages: [] }))
  assert.equal(called, 1)
  assert.equal(unauthorized[0].reason.kind, 'error')
  assert.equal(unauthorized[0].reason.failure.code, 'AUTH')
  assert.equal(JSON.stringify(unauthorized).includes('secret'), false)

  const malformed = new OpenAiCompletionsAdapter({
    ...base,
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret' }),
    fetchImpl: async () => sseResponse(['data: {bad json}\n\n']),
  })
  const badChunks = await collect(malformed.stream({ model: 'system-chat', messages: [] }))
  assert.equal(badChunks.at(-1).reason.failure.code, 'MALFORMED_RESPONSE')

  const expired = new OpenAiCompletionsAdapter({
    ...base,
    now: () => Date.parse('2031-01-01T00:00:00Z'),
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret', expiresAt: '2030-01-01T00:00:00Z' }),
    fetchImpl: async () => { throw new Error('must not fetch') },
  })
  const expiredChunks = await collect(expired.stream({ model: 'system-chat', messages: [] }))
  assert.equal(expiredChunks[0].reason.failure.code, 'AUTH')

  const abort = new AbortController()
  abort.abort()
  let abortedFetch = 0
  const aborted = new OpenAiCompletionsAdapter({
    ...base,
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret' }),
    fetchImpl: async () => { abortedFetch++; return sseResponse([]) },
  })
  const abortedChunks = await collect(aborted.stream({ model: 'system-chat', messages: [], signal: abort.signal }))
  assert.equal(abortedFetch, 0)
  assert.deepEqual(abortedChunks, [{
    type: 'finish',
    reason: { kind: 'aborted', failure: { code: 'ABORTED', message: 'Request aborted' } },
  }])

  const closed = new OpenAiCompletionsAdapter({
    ...base,
    readModelRecord: async () => ({ generationId: 'gen-1', token: 'secret' }),
    fetchImpl: async () => sseResponse(['data: {"choices":[{"delta":{"content":"partial"}}]}\n\n']),
  })
  const closedChunks = await collect(closed.stream({ model: 'system-chat', messages: [] }))
  assert.equal(closedChunks.at(-1).reason.failure.code, 'STREAM_CLOSED')
})

test('model runtime registers a stable route, saves and restores the default selection', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel()
  const runtime = createModelRuntime({
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    credentialStore: store,
  })
  const route = modelRouteName('customer-system')
  const first = await runtime.apply({
    snapshot: snapshotWith(),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(first.ok, true)
  assert.equal(first.available, true)
  assert.deepEqual(llm.providers(), [route])
  assert.equal(llm.registerCalls.length, 1)
  assert.deepEqual(defaults.saves[0], { provider: route, model: 'system-chat' })
  assert.deepEqual(defaults.currentSelection(), { provider: route, model: 'system-chat' })
  const modelRecord1 = credentials.getRecordPayload('dsh-customizer/model')
  assert.equal(modelRecord1.token, 'model-token-1')
  assert.equal(modelRecord1.sessionId, 'sess-1')
  assert.deepEqual(runtime.state(), { available: true, provider: 'customer-system', model: 'system-chat' })

  // Same provider revision rotates the credential and swaps the adapter in place.
  const second = await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.revision = 2; raw.model.token = 'model-token-2' }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 2,
  })
  assert.equal(second.available, true)
  assert.equal(llm.registerCalls.length, 1)
  const modelRecord2 = credentials.getRecordPayload('dsh-customizer/model')
  assert.equal(modelRecord2.token, 'model-token-2')
  assert.notEqual(modelRecord2.generationId, modelRecord1.generationId)
  const router = llm.adapterFor(route)
  const prepared = await router.prepareCall(route, 'system-chat')
  assert.equal(prepared.model.id, 'system-chat')

  // A user-chosen native model is not overwritten by later snapshots or removal.
  defaults.selection = { provider: 'deepseek', model: 'native-model' }
  const savesBefore = defaults.saves.length
  await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.revision = 3; raw.model.token = 'model-token-3' }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 3,
  })
  assert.equal(defaults.saves.length, savesBefore)
  assert.deepEqual(defaults.currentSelection(), { provider: 'deepseek', model: 'native-model' })
  const removed = await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.revision = 4; raw.model = null }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 4,
  })
  assert.equal(removed.available, false)
  assert.deepEqual(llm.providers(), [])
  assert.equal(credentials.getRecord('dsh-customizer/model'), undefined)
  assert.deepEqual(defaults.currentSelection(), { provider: 'deepseek', model: 'native-model' })
  assert.deepEqual(runtime.state(), { available: false, provider: null, model: null })
})

test('model runtime forwards the attachment provider to the active image-capable adapter', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel()
  const attachment = {
    attachmentId: 'sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    mediaType: 'image/png',
    bytes: 1,
    width: 32,
    height: 32,
  }
  const requests = []
  let reads = 0
  const runtime = createModelRuntime({
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    credentialStore: store,
    getAttachments: () => ({
      async readImageRequest(ref, target) {
        reads += 1
        return {
          attachment: ref,
          mediaType: 'image/png',
          data: new Uint8Array([1]),
          bytes: 1,
          width: target.width,
          height: target.height,
        }
      },
    }),
    fetchImpl: async (_url, init) => {
      requests.push(JSON.parse(init.body))
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
        'data: [DONE]\n\n',
      ])
    },
  })
  const route = modelRouteName('deepseek')
  const applied = await runtime.apply({
    snapshot: deepSeekSnapshot(),
    sessionId: 'sess-image',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(applied.available, true)
  const router = llm.adapterFor(route)
  assert.deepEqual(
    (await router.listModels(route)).map(({ id, inputModalities }) => ({ id, inputModalities })),
    [
      { id: 'deepseek-flash', inputModalities: ['text', 'image'] },
      { id: 'deepseek-v4-pro', inputModalities: ['text'] },
    ],
  )
  const prepared = await router.prepareCall(route, 'deepseek-flash')
  const chunks = await collect(prepared.stream({
    provider: route,
    model: 'deepseek-flash',
    messages: [{ role: 'user', content: [{ type: 'image', attachment }] }],
  }))
  assert.equal(chunks.at(-1).type, 'finish')
  assert.equal(reads, 1)
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0].messages[0].content, [{
    type: 'image_url',
    image_url: { url: 'data:image/png;base64,AQ==' },
  }])
  await runtime.dispose()
})

test('model runtime adopts the authorized model when no default model is selected', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel({ provider: '', model: '' })
  const runtime = createModelRuntime({
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    credentialStore: store,
  })
  const route = modelRouteName('customer-system')
  const result = await runtime.apply({
    snapshot: snapshotWith(),
    sessionId: 'sess-empty',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(result.available, true)
  assert.deepEqual(defaults.currentSelection(), { provider: route, model: 'system-chat' })
})

test('model runtime restores the original default when the plugin selection is still active', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel()
  const runtime = createModelRuntime({
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    credentialStore: store,
  })
  await runtime.apply({
    snapshot: snapshotWith(),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 1,
  })
  await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.revision = 2; raw.model = null }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 2,
  })
  assert.deepEqual(defaults.currentSelection(), { provider: 'deepseek', model: 'native-model' })
  assert.equal(defaults.saves.length, 2)
  assert.deepEqual(defaults.saves[1], { provider: 'deepseek', model: 'native-model' })
  assert.deepEqual(llm.providers(), [])
})

test('model runtime disables unsupported/expired models and restores selection on expiry', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel()
  let clock = Date.parse('2026-01-01T00:00:00Z')
  const runtime = createModelRuntime({
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    credentialStore: store,
    now: () => clock,
  })
  const unsupported = await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.model.protocol = 'future-protocol' }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(unsupported.available, false)
  assert.equal(unsupported.unsupported, true)
  assert.deepEqual(llm.providers(), [])
  assert.equal(credentials.getRecord('dsh-customizer/model'), undefined)
  assert.deepEqual(runtime.state(), { available: false, provider: 'customer-system', model: 'system-chat' })

  const expiredSnapshot = snapshotWith((raw) => {
    raw.revision = 2
    raw.model.expiresAt = '2026-01-01T00:00:10Z'
  })
  const applied = await runtime.apply({
    snapshot: expiredSnapshot,
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 2,
  })
  assert.equal(applied.available, true)
  assert.deepEqual(llm.providers(), ['dsh-customizer-customer-system'])
  clock += 20_000
  assert.equal(runtime.state().available, false)
  await new Promise((resolve) => setTimeout(resolve, 5))
  assert.deepEqual(llm.providers(), [])
  assert.deepEqual(defaults.currentSelection(), { provider: 'deepseek', model: 'native-model' })
  await runtime.dispose()
})
