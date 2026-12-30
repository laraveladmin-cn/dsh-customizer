/** Translate DSH request/message values into an OpenAI Chat Completions request. */

function blocksOf(message) {
  if (typeof message?.content === 'string') return [{ type: 'text', text: message.content }]
  return Array.isArray(message?.content) ? message.content : []
}

function textOf(blocks) {
  return blocks
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('')
}

function mapMessages(messages = [], { includeReasoningContent = false } = {}) {
  const out = []
  for (const message of messages) {
    if (!message || typeof message !== 'object') continue
    const blocks = blocksOf(message)
    const role = message.role
    if (role === 'system' || role === 'developer') {
      out.push({ role: 'system', content: textOf(blocks) })
      continue
    }
    if (role === 'user') {
      out.push({ role: 'user', content: textOf(blocks) })
      continue
    }
    if (role === 'assistant') {
      const reasoningContent = blocks
        .filter((block) => block && block.type === 'reasoning' && typeof block.text === 'string')
        .map((block) => block.text)
        .join('')
      const toolCalls = blocks
        .filter((block) => block && block.type === 'tool-call')
        .map((block) => ({
          id: String(block.id || ''),
          type: 'function',
          function: { name: String(block.name || ''), arguments: String(block.arguments ?? '') },
        }))
      const text = textOf(blocks)
      const entry = { role: 'assistant', content: text.length > 0 ? text : (toolCalls.length > 0 ? null : '') }
      if (includeReasoningContent) entry.reasoning_content = reasoningContent
      if (toolCalls.length > 0) entry.tool_calls = toolCalls
      out.push(entry)
      continue
    }
    if (role === 'tool') {
      const callId = message.toolCallId ?? message.source?.callId ?? ''
      out.push({ role: 'tool', tool_call_id: String(callId), content: textOf(blocks) })
    }
  }
  return out
}

function mapTools(tools = []) {
  return tools
    .filter((tool) => tool && typeof tool === 'object' && typeof tool.name === 'string')
    .map((tool) => ({
      type: 'function',
      function: {
        name: tool.name,
        description: typeof tool.description === 'string' ? tool.description : '',
        parameters: tool.parameters && typeof tool.parameters === 'object'
          ? tool.parameters
          : { type: 'object', properties: {} },
      },
    }))
}

/**
 * Build the JSON request body for `POST {baseUrl}/chat/completions`.
 * @param {object} options - DSH GenerateOptions-like request.
 * @returns {object} request body safe to serialize.
 */
export function buildOpenAiChatRequest({
  model,
  messages = [],
  system,
  tools = [],
  temperature,
  maxTokens,
  stop,
  reasoningEffort,
  includeReasoningContent = false,
} = {}) {
  const mapped = []
  if (typeof system === 'string' && system.length > 0) {
    mapped.push({ role: 'system', content: system })
  }
  mapped.push(...mapMessages(messages, { includeReasoningContent }))
  const body = {
    model: String(model ?? ''),
    messages: mapped,
    stream: true,
    stream_options: { include_usage: true },
  }
  if (typeof temperature === 'number' && Number.isFinite(temperature)) body.temperature = temperature
  if (Number.isInteger(maxTokens) && maxTokens > 0) body.max_tokens = maxTokens
  if (Array.isArray(stop) && stop.length > 0) {
    body.stop = stop.filter((item) => typeof item === 'string')
  }
  const toolList = mapTools(tools)
  if (toolList.length > 0) body.tools = toolList
  if (reasoningEffort === 'off') {
    body.thinking = { type: 'disabled' }
  } else if (reasoningEffort === 'low' || reasoningEffort === 'high' || reasoningEffort === 'max') {
    body.thinking = { type: 'enabled' }
    body.reasoning_effort = reasoningEffort
  }
  return body
}

export function chatCompletionsUrl(baseUrl) {
  const base = String(baseUrl || '').replace(/\/+$/, '')
  return `${base}/chat/completions`
}
