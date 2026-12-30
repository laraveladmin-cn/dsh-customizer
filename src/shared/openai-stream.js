/** Map OpenAI Chat Completions streaming chunks to DSH StreamChunk values. */

function failure(code, message) {
  return { code, message }
}

export function mapOpenAiUsage(raw) {
  if (!raw || typeof raw !== 'object') return null
  const prompt = Number.isInteger(raw.prompt_tokens) && raw.prompt_tokens >= 0 ? raw.prompt_tokens : 0
  const completion = Number.isInteger(raw.completion_tokens) && raw.completion_tokens >= 0 ? raw.completion_tokens : 0
  const details = raw.prompt_tokens_details && typeof raw.prompt_tokens_details === 'object'
    ? raw.prompt_tokens_details
    : {}
  const completionDetails = raw.completion_tokens_details && typeof raw.completion_tokens_details === 'object'
    ? raw.completion_tokens_details
    : {}
  const cachedRaw = details.cached_tokens ?? raw.prompt_cache_hit_tokens
  const cached = Number.isInteger(cachedRaw) && cachedRaw > 0 ? cachedRaw : 0
  const reasoningRaw = completionDetails.reasoning_tokens
  const reasoning = Number.isInteger(reasoningRaw) && reasoningRaw > 0 ? reasoningRaw : 0
  const usage = {
    inputTokens: Math.max(0, prompt - cached),
    outputTokens: completion,
  }
  if (Number.isInteger(raw.total_tokens) && raw.total_tokens >= 0) usage.totalTokens = raw.total_tokens
  if (cached > 0) usage.cacheReadTokens = cached
  if (reasoning > 0) usage.reasoningTokens = reasoning
  return usage
}

function mapErrorPayload(error) {
  const text = `${error?.code ?? ''} ${error?.type ?? ''} ${error?.message ?? ''}`.toLowerCase()
  if (/invalid_api_key|authentication|unauthorized|invalid token/.test(text)) {
    return failure('AUTH', 'The model provider rejected the credential')
  }
  if (/rate.?limit|too many requests/.test(text)) {
    return failure('RATE_LIMIT', 'The model provider rate limited the request')
  }
  if (/context.*(length|window)|maximum context/.test(text)) {
    return failure('CONTEXT_WINDOW_EXCEEDED', 'The request exceeds the model context window')
  }
  if (/quota|insufficient.*(balance|credit)/.test(text)) {
    return failure('QUOTA', 'The model provider quota is exhausted')
  }
  return failure('SERVER', 'The model provider returned an error')
}

function mapFinishReason(reason, hasToolCalls) {
  switch (reason) {
    case 'tool_calls':
    case 'function_call':
      return { kind: 'tool-calls' }
    case 'length':
      return { kind: 'max-tokens' }
    case 'content_filter':
      return { kind: 'error', failure: failure('CONTENT_REFUSED', 'The model refused to produce content') }
    case 'stop':
      return { kind: 'stop' }
    default:
      return { kind: hasToolCalls ? 'tool-calls' : reason ? 'stop' : 'stop' }
  }
}

function blockObject(block) {
  if (block.blockType === 'tool-call') {
    return { type: 'tool-call', id: block.id || `call-${block.index}`, name: block.name || '', arguments: block.arguments }
  }
  if (block.blockType === 'reasoning') return { type: 'reasoning', text: block.text }
  return { type: 'text', text: block.text }
}

/** Stateful mapper: feed parsed JSON chunks, then call end() for terminal chunks. */
export class OpenAiStreamMapper {
  constructor() {
    this.blocks = new Map()
    this.order = []
    this.nextIndex = 0
    this.textBlock = null
    this.reasoningBlock = null
    this.toolCalls = new Map()
    this.usage = null
    this.finishReason = undefined
    this.error = null
    this.terminal = false
  }

  get hasFinishReason() {
    return this.finishReason !== undefined
  }

  get hasToolCalls() {
    return this.toolCalls.size > 0
  }

  newBlock(blockType) {
    const index = this.nextIndex++
    const block = {
      index,
      blockType,
      text: '',
      id: null,
      name: '',
      arguments: '',
    }
    this.blocks.set(index, block)
    this.order.push(index)
    return block
  }

  pushText(kind, text) {
    const out = []
    let block = kind === 'reasoning' ? this.reasoningBlock : this.textBlock
    if (!block) {
      block = this.newBlock(kind)
      if (kind === 'reasoning') this.reasoningBlock = block
      else this.textBlock = block
      out.push({ type: 'block-start', index: block.index, blockType: kind })
    }
    block.text += text
    out.push({
      type: kind === 'reasoning' ? 'reasoning-delta' : 'text-delta',
      index: block.index,
      text,
    })
    return out
  }

  pushToolCall(raw, fallbackIndex = 0) {
    const out = []
    const key = Number.isInteger(raw.index) ? raw.index : fallbackIndex
    let state = this.toolCalls.get(key)
    if (!state) {
      state = this.newBlock('tool-call')
      this.toolCalls.set(key, state)
      out.push({ type: 'block-start', index: state.index, blockType: 'tool-call' })
    }
    let nameChanged = false
    if (typeof raw.id === 'string' && raw.id.length > 0) state.id = raw.id
    const fn = raw.function && typeof raw.function === 'object' ? raw.function : raw
    let argsDelta = ''
    if (typeof fn.name === 'string' && fn.name.length > 0) {
      if (state.name === '') {
        state.name = fn.name
        nameChanged = true
      } else if (state.name !== fn.name) {
        if (fn.name.startsWith(state.name)) state.name = fn.name
        else state.name += fn.name
        nameChanged = true
      }
    }
    if (typeof fn.arguments === 'string' && fn.arguments.length > 0) {
      state.arguments += fn.arguments
      argsDelta = fn.arguments
    }
    if (state.name || argsDelta || state.id) {
      out.push({
        type: 'tool-call-delta',
        index: state.index,
        id: state.id || `call-${state.index}`,
        ...(nameChanged ? { name: state.name } : {}),
        argumentsDelta: argsDelta,
      })
    }
    return out
  }

  /** Feed one parsed OpenAI stream object. */
  push(raw) {
    if (this.terminal) return []
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      this.error = failure('MALFORMED_RESPONSE', 'Malformed model stream chunk')
      return []
    }
    if (raw.error) {
      this.error = mapErrorPayload(raw.error)
      return []
    }
    const out = []
    if (raw.usage) {
      const usage = mapOpenAiUsage(raw.usage)
      if (usage) this.usage = usage
    }
    if (raw.choices !== undefined && !Array.isArray(raw.choices)) {
      this.error = failure('MALFORMED_RESPONSE', 'Malformed model stream choices')
      return []
    }
    const choice = Array.isArray(raw.choices) ? raw.choices[0] : undefined
    if (!choice || typeof choice !== 'object') return out
    const delta = choice.delta && typeof choice.delta === 'object' ? choice.delta : {}
    if (typeof delta.reasoning_content === 'string' && delta.reasoning_content.length > 0) {
      out.push(...this.pushText('reasoning', delta.reasoning_content))
    } else if (typeof delta.reasoning === 'string' && delta.reasoning.length > 0) {
      out.push(...this.pushText('reasoning', delta.reasoning))
    }
    if (typeof delta.content === 'string' && delta.content.length > 0) {
      out.push(...this.pushText('text', delta.content))
    } else if (Array.isArray(delta.content)) {
      for (const part of delta.content) {
        if (typeof part === 'string' && part.length > 0) out.push(...this.pushText('text', part))
        else if (part && typeof part.text === 'string' && part.text.length > 0) {
          out.push(...this.pushText('text', part.text))
        }
      }
    }
    if (Array.isArray(delta.tool_calls)) {
      for (let i = 0; i < delta.tool_calls.length; i++) {
        const call = delta.tool_calls[i]
        if (call && typeof call === 'object') out.push(...this.pushToolCall(call, i))
      }
    } else if (delta.function_call && typeof delta.function_call === 'object') {
      out.push(...this.pushToolCall({ ...delta.function_call, index: 0 }, 0))
    }
    if (choice.finish_reason !== undefined && choice.finish_reason !== null) {
      this.finishReason = String(choice.finish_reason)
    }
    return out
  }

  /** Emit block ends, usage and the terminal finish chunk. */
  end({ aborted = false } = {}) {
    if (this.terminal) return []
    this.terminal = true
    if (aborted) {
      return [{
        type: 'finish',
        reason: { kind: 'aborted', failure: failure('ABORTED', 'Request aborted') },
      }]
    }
    if (this.error) {
      return [{ type: 'finish', reason: { kind: 'error', failure: this.error } }]
    }
    const out = []
    for (const index of this.order) {
      const block = this.blocks.get(index)
      out.push({ type: 'block-end', index, block: blockObject(block) })
    }
    if (this.usage) out.push({ type: 'usage', usage: this.usage })
    out.push({ type: 'finish', reason: mapFinishReason(this.finishReason, this.hasToolCalls) })
    return out
  }

  /** Terminate with a stable failure, discarding an in-progress normal finish. */
  fail(code, message, { aborted = false } = {}) {
    if (this.terminal) return []
    this.terminal = true
    return [{
      type: 'finish',
      reason: {
        kind: aborted ? 'aborted' : 'error',
        failure: failure(code, message),
      },
    }]
  }
}
