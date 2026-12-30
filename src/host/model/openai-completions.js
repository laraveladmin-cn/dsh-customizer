import { Buffer } from 'node:buffer'

import { localizedTextDefault } from '../../shared/localize.js'
import { inputModalitiesFor, isDeepSeekModel } from '../../shared/model-capabilities.js'
import {
  estimateVisionTokens,
  imageRequestTargetFor,
  offloadedImageText,
  textOnlyImageText,
} from '../../shared/openai-image.js'
import { buildOpenAiChatRequest, chatCompletionsUrl } from '../../shared/openai-request.js'
import { OpenAiStreamMapper } from '../../shared/openai-stream.js'
import { createSseParser } from '../../shared/sse.js'

const ATTRIBUTION_USER_AGENT = 'deepseek-harness/0.4.0 (+https://github.com/deepseek-ai/deepseek-harness)'
const IMAGE_MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
const MAX_REQUEST_IMAGES = 600
const MAX_REQUEST_IMAGE_BASE64_BYTES = 40 * 1024 * 1024

// Matches the visible official DeepSeek selector levels (the official
// providers hide "off" in the model menu); the adapter maps to DeepSeek's
// OpenAI-compatible `thinking` + `reasoning_effort` controls.
const DEEPSEEK_REASONING_EFFORTS = [
  { id: 'low', name: 'Low', description: 'Prefer for routine or latency-sensitive tasks.' },
  { id: 'high', name: 'High', description: 'The default balance for most tasks.' },
  { id: 'max', name: 'Max', description: 'Reserve for the hardest quality-first tasks.' },
]

function reasoningInfoFor(snapshot, model) {
  if (!isDeepSeekModel(snapshot, model)) return undefined
  return {
    efforts: DEEPSEEK_REASONING_EFFORTS.map((effort) => ({ ...effort })),
    defaultEffort: 'high',
  }
}

function effectiveReasoningEffort(value) {
  return value === 'off' || value === 'low' || value === 'high' || value === 'max' ? value : 'high'
}

/**
 * DSH's selector badge expects `string | { en, [locale]: string }`,
 * while the server contract delivers `LocalizedText({ default, translations })`.
 */
function badgeForDsh(badge) {
  if (!badge || typeof badge !== 'object') return undefined
  const text = badge.text
  if (typeof text === 'string') return { text, tone: badge.tone }
  const def = typeof text?.default === 'string' ? text.default : ''
  const translations = text?.translations && typeof text.translations === 'object' ? text.translations : {}
  const localized = {}
  for (const [key, value] of Object.entries(translations)) {
    if (typeof value === 'string' && value.trim() !== '') localized[key.toLowerCase()] = value
  }
  if (Object.keys(localized).length === 0) {
    return def.trim() !== '' ? { text: def, tone: badge.tone } : undefined
  }
  localized.en = localized.en || def
  if (!localized.en) return undefined
  return { text: localized, tone: badge.tone }
}

function failureChunk(code, message, { aborted = false, status } = {}) {
  return {
    type: 'finish',
    reason: {
      kind: aborted ? 'aborted' : 'error',
      failure: {
        code,
        message,
        ...(status === undefined ? {} : { status }),
      },
    },
  }
}

function httpFailureCode(status) {
  if (status === 401 || status === 403) return 'AUTH'
  if (status === 429) return 'RATE_LIMIT'
  if (status === 400 || status === 422) return 'INVALID_REQUEST'
  if (status === 404) return 'MODEL_UNSUPPORTED'
  if (status >= 500) return 'SERVER'
  return `HTTP_${status}`
}

/**
 * OpenAI Chat Completions adapter for one entitlement model generation.
 * The token is always read from the Host credential record on each request.
 */
export class OpenAiCompletionsAdapter {
  constructor({
    routeName,
    snapshot,
    generationId,
    readModelRecord,
    fetchImpl = fetch,
    now = () => Date.now(),
    getAttachments = () => undefined,
  }) {
    const { token: _token, ...safeSnapshot } = snapshot || {}
    this.routeName = routeName
    this.snapshot = safeSnapshot
    this.generationId = generationId
    this.readModelRecord = readModelRecord
    this.fetchImpl = fetchImpl
    this.now = now
    this.getAttachments = getAttachments
    this.expiresAtMs = snapshot.expiresAt ? Date.parse(snapshot.expiresAt) : null
  }

  providerInfo(provider) {
    const name = localizedTextDefault(this.snapshot.displayName) || this.snapshot.provider || provider
    return { id: provider, name: name || provider }
  }

  providerRetryPolicy() {
    return undefined
  }

  imageRequestPricing(_provider, model) {
    const entry = this.snapshot.models.find((item) => item.id === model)
    if (!entry) return undefined
    const imageCapable = inputModalitiesFor(this.snapshot, model).includes('image')
    return {
      priceImages: (images) => images.map((block) => {
        const ref = block?.attachment || {}
        if (!imageCapable) return { visualTokens: 0, text: textOnlyImageText(ref) }
        if (block?.offloaded === true) return { visualTokens: 0, text: offloadedImageText(ref) }
        const target = this.imageRequestTarget(this.routeName, model, ref)
        return { visualTokens: estimateVisionTokens(target.width, target.height), text: '' }
      }),
    }
  }

  imageRequestTarget(_provider, _model, image) {
    return imageRequestTargetFor(image)
  }

  async listModels() {
    return this.snapshot.models.map((model) => ({
      provider: this.routeName,
      id: model.id,
      name: localizedTextDefault(model.displayName) || model.id,
      ...(badgeForDsh(model.badge) ? { badge: badgeForDsh(model.badge) } : {}),
      inputModalities: inputModalitiesFor(this.snapshot, model.id),
    }))
  }

  async resolveModel(provider, model, signal) {
    if (signal?.aborted) throw Object.assign(new Error('aborted'), { code: 'ABORTED' })
    const entry = this.snapshot.models.find((item) => item.id === model)
    const resolved = {
      provider,
      id: model,
      name: localizedTextDefault(entry?.displayName) || model,
      inputModalities: inputModalitiesFor(this.snapshot, model),
    }
    if (entry?.contextWindow) resolved.context = { contextWindow: entry.contextWindow }
    if (entry?.maxTokens) resolved.defaultMaxTokens = entry.maxTokens
    const reasoning = reasoningInfoFor(this.snapshot, model)
    if (reasoning) resolved.reasoning = reasoning
    return resolved
  }

  async prepareCall(provider, model, signal) {
    const resolved = await this.resolveModel(provider, model, signal)
    return {
      model: resolved,
      stream: (options) => this.stream(options),
    }
  }

  async prepareImages(messages = [], model, signal) {
    const blocks = []
    for (const message of messages) {
      if (!message || typeof message !== 'object' || !Array.isArray(message.content)) continue
      for (const block of message.content) {
        if (!block || block.type !== 'image') continue
        if (message.role === 'assistant') throw new Error('images cannot be sent in assistant messages')
        blocks.push(block)
      }
    }
    const retained = blocks.filter((block) => block.offloaded !== true)
    if (retained.length === 0) return new Map()
    if (!inputModalitiesFor(this.snapshot, model).includes('image')) {
      throw new Error('the selected model does not accept images')
    }
    if (retained.length > MAX_REQUEST_IMAGES) throw new Error('too many images')
    const getAttachments = typeof this.getAttachments === 'function' ? this.getAttachments : undefined
    const attachments = getAttachments ? getAttachments() : undefined
    if (!attachments || typeof attachments.readImageRequest !== 'function') {
      throw new Error('image attachments are unavailable')
    }
    const urls = new Map()
    let totalBase64Bytes = 0
    for (const block of retained) {
      const ref = block.attachment
      const id = typeof ref?.attachmentId === 'string' ? ref.attachmentId : ''
      if (!id) throw new Error('image attachment is invalid')
      if (urls.has(id)) continue
      if (signal?.aborted) throw new Error('aborted')
      const version = await attachments.readImageRequest(
        ref,
        this.imageRequestTarget(this.routeName, model, ref),
        signal,
      )
      if (signal?.aborted) throw new Error('aborted')
      const data = version?.data
      if (!(data instanceof Uint8Array) || data.length === 0 || !IMAGE_MEDIA_TYPES.has(version?.mediaType)) {
        throw new Error('request image is invalid')
      }
      const encoded = Buffer.from(data).toString('base64')
      totalBase64Bytes += encoded.length
      if (totalBase64Bytes > MAX_REQUEST_IMAGE_BASE64_BYTES) throw new Error('request image payload is too large')
      urls.set(id, `data:${version.mediaType};base64,${encoded}`)
    }
    return urls
  }

  async *stream(options) {
    const signal = options?.signal
    if (signal?.aborted) {
      yield failureChunk('ABORTED', 'Request aborted', { aborted: true })
      return
    }
    let record = null
    try {
      record = await this.readModelRecord()
    } catch {
      record = null
    }
    if (
      !record
      || record.generationId !== this.generationId
      || typeof record.token !== 'string'
      || record.token.length === 0
    ) {
      yield failureChunk('MISSING_CREDENTIAL', 'The model credential is not available')
      return
    }
    const recordExpiry = record.expiresAt ? Date.parse(record.expiresAt) : Number.NaN
    if (
      (Number.isFinite(this.expiresAtMs) && this.now() >= this.expiresAtMs)
      || (Number.isFinite(recordExpiry) && this.now() >= recordExpiry)
    ) {
      yield failureChunk('AUTH', 'The model credential has expired')
      return
    }
    if (signal?.aborted) {
      yield failureChunk('ABORTED', 'Request aborted', { aborted: true })
      return
    }

    let imageUrls
    try {
      imageUrls = await this.prepareImages(options.messages, options.model, signal)
    } catch {
      if (signal?.aborted) {
        yield failureChunk('ABORTED', 'Request aborted', { aborted: true })
      } else {
        yield failureChunk('INVALID_REQUEST', 'The model request images could not be prepared')
      }
      return
    }

    let body
    const deepSeekReasoning = isDeepSeekModel(this.snapshot, options.model)
    try {
      body = buildOpenAiChatRequest({
        model: options.model,
        messages: options.messages,
        system: options.system,
        tools: options.tools,
        temperature: options.temperature,
        maxTokens: options.maxTokens,
        stop: options.stop,
        reasoningEffort: deepSeekReasoning ? effectiveReasoningEffort(options.reasoningEffort) : undefined,
        includeReasoningContent: deepSeekReasoning,
        imageUrls,
      })
    } catch {
      yield failureChunk('INVALID_REQUEST', 'The model request could not be prepared')
      return
    }

    let response
    try {
      response = await this.fetchImpl(chatCompletionsUrl(this.snapshot.baseUrl), {
        method: 'POST',
        redirect: 'manual',
        headers: {
          accept: 'text/event-stream',
          'content-type': 'application/json',
          authorization: `Bearer ${record.token}`,
          'user-agent': ATTRIBUTION_USER_AGENT,
        },
        body: JSON.stringify(body),
        signal,
      })
    } catch {
      if (signal?.aborted) yield failureChunk('ABORTED', 'Request aborted', { aborted: true })
      else yield failureChunk('TRANSPORT', 'The model provider could not be reached')
      return
    }
    if (signal?.aborted) {
      try { await response.body?.cancel?.() } catch { /* ignore */ }
      yield failureChunk('ABORTED', 'Request aborted', { aborted: true })
      return
    }
    if (response.status >= 300 && response.status < 400) {
      try { await response.body?.cancel?.() } catch { /* ignore */ }
      yield failureChunk('SERVER', 'The model provider returned a redirect', { status: response.status })
      return
    }
    if (!response.ok) {
      try { await response.body?.cancel?.() } catch { /* ignore */ }
      yield failureChunk(httpFailureCode(response.status), `Model request failed with HTTP ${response.status}`, {
        status: response.status,
      })
      return
    }
    if (!response.body) {
      yield failureChunk('EMPTY_RESPONSE', 'The model provider returned an empty stream')
      return
    }

    const mapper = new OpenAiStreamMapper()
    const pending = []
    let parseError = false
    let sawDone = false
    const parser = createSseParser(({ data }) => {
      if (data === '[DONE]') {
        sawDone = true
        return
      }
      let parsed
      try {
        parsed = JSON.parse(data)
      } catch {
        parseError = true
        return
      }
      pending.push(...mapper.push(parsed))
    })
    const decoder = new TextDecoder('utf-8')
    const reader = response.body.getReader()
    try {
      while (true) {
        if (signal?.aborted) {
          try { await reader.cancel() } catch { /* ignore */ }
          yield* mapper.fail('ABORTED', 'Request aborted', { aborted: true })
          return
        }
        const { done, value } = await reader.read()
        if (done) break
        parser.push(decoder.decode(value, { stream: true }))
        while (pending.length > 0) yield pending.shift()
        if (parseError || mapper.error) {
          try { await reader.cancel() } catch { /* ignore */ }
          break
        }
      }
      parser.push(decoder.decode())
      parser.end()
      while (pending.length > 0) yield pending.shift()
    } catch {
      if (signal?.aborted) yield* mapper.fail('ABORTED', 'Request aborted', { aborted: true })
      else yield* mapper.fail('STREAM_CLOSED', 'The model stream ended unexpectedly')
      return
    } finally {
      try { reader.releaseLock?.() } catch { /* ignore */ }
    }
    if (signal?.aborted) {
      yield* mapper.fail('ABORTED', 'Request aborted', { aborted: true })
      return
    }
    if (parseError) {
      yield* mapper.fail('MALFORMED_RESPONSE', 'The model provider returned a malformed stream event')
      return
    }
    if (mapper.error) {
      yield* mapper.end()
      return
    }
    if (!sawDone && !mapper.hasFinishReason) {
      yield* mapper.fail('STREAM_CLOSED', 'The model stream closed before completion')
      return
    }
    yield* mapper.end()
  }
}
