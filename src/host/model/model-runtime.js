import { randomUUID } from 'node:crypto'

import { isOpenAiCompletionsModel } from '../../shared/entitlements.js'
import { OpenAiCompletionsAdapter } from './openai-completions.js'

const MODEL_ROUTE_PREFIX = 'dsh-customizer-'

export function modelRouteName(provider) {
  return `${MODEL_ROUTE_PREFIX}${provider}`
}

/** Keeps one registered LLM route whose adapter generation swaps synchronously. */
class SwitchableAdapter {
  constructor(adapter) {
    this.current = adapter
  }

  setAdapter(adapter) {
    this.current = adapter
  }

  providerInfo(provider) {
    return this.current.providerInfo(provider)
  }

  providerRetryPolicy(provider) {
    return this.current.providerRetryPolicy?.(provider)
  }

  imageRequestPricing(provider, model) {
    return this.current.imageRequestPricing?.(provider, model)
  }

  imageRequestTarget(provider, model, image) {
    return this.current.imageRequestTarget?.(provider, model, image) ?? undefined
  }

  listModels(provider) {
    return this.current.listModels(provider)
  }

  resolveModel(provider, model, signal) {
    return this.current.resolveModel(provider, model, signal)
  }

  prepareCall(provider, model, signal) {
    return this.current.prepareCall(provider, model, signal)
  }

  stream(options) {
    return this.current.stream(options)
  }
}

/**
 * Coordinates the plugin-owned LLM provider route, model credentials and the
 * saved user default selection.
 */
export function createModelRuntime({
  getLlm,
  getDefaultModel,
  credentialStore,
  getAttachments,
  fetchImpl = fetch,
  now = () => Date.now(),
  logger,
  requestTimeoutMs,
} = {}) {
  let active = null
  let savedSelection = null
  let expiryTimer = null
  let lastInfo = { provider: null, model: null }
  let disposed = false

  function logCode(code) {
    logger?.warn?.(`[dsh-customizer] model runtime (${code || 'error'})`)
  }

  function selectionService() {
    return typeof getDefaultModel === 'function' ? getDefaultModel() : undefined
  }

  async function captureSelection() {
    if (savedSelection !== null) return
    const service = selectionService()
    if (!service || typeof service.currentSelection !== 'function') return
    try {
      const current = service.currentSelection()
      if (current && typeof current.provider === 'string' && typeof current.model === 'string') {
        savedSelection = { ...current }
      }
    } catch {
      logCode('SELECTION_READ_FAILED')
    }
  }

  async function restoreSelection(routeName) {
    const saved = savedSelection
    savedSelection = null
    const service = selectionService()
    if (!saved || !service || typeof service.currentSelection !== 'function' || typeof service.saveSelection !== 'function') {
      return
    }
    try {
      const current = service.currentSelection()
      if (current?.provider === routeName) await service.saveSelection(saved)
    } catch {
      logCode('SELECTION_RESTORE_FAILED')
    }
  }

  async function isSelectionAvailable(selection, llm) {
    if (!selection || typeof selection.provider !== 'string' || !selection.provider
      || typeof selection.model !== 'string' || !selection.model) {
      return false
    }
    if (!llm || typeof llm.listProviders !== 'function') return true
    try {
      const providers = llm.listProviders()
      if (!Array.isArray(providers) || !providers.some(provider => provider?.id === selection.provider)) {
        return false
      }
      if (typeof llm.listModels === 'function') {
        const models = await llm.listModels(selection.provider)
        return Array.isArray(models) && models.some(entry => entry?.id === selection.model)
      }
      return true
    } catch {
      return false
    }
  }

  async function ensureDefaultSelection(routeName, model, { force, llm }) {
    const service = selectionService()
    if (!service || typeof service.currentSelection !== 'function' || typeof service.saveSelection !== 'function') {
      return
    }
    await captureSelection()
    try {
      const current = service.currentSelection()
      const owned = current?.provider === routeName
      const available = await isSelectionAvailable(current, llm)
      // 没有默认模型或默认模型已不可用时，登录后自动接管为本次授权的默认模型。
      const shouldAdopt = force || owned || !available
      if (shouldAdopt) {
        if (!(current?.provider === routeName && current?.model === model)) {
          await service.saveSelection({ provider: routeName, model })
        }
      }
    } catch {
      logCode('SELECTION_SAVE_FAILED')
    }
  }

  function clearExpiryTimer() {
    if (expiryTimer) clearTimeout(expiryTimer)
    expiryTimer = null
  }

  function scheduleExpiry(generationId) {
    clearExpiryTimer()
    if (!active || !active.expiresAtMs || !Number.isFinite(active.expiresAtMs)) return
    const delay = Math.max(0, active.expiresAtMs - now())
    const arm = (remaining) => {
      const bounded = Math.min(remaining, 2_147_483_647)
      expiryTimer = setTimeout(() => {
        expiryTimer = null
        if (!active || active.generationId !== generationId) return
        if (now() < active.expiresAtMs) {
          const rest = active.expiresAtMs - now()
          if (rest > 2_147_483_647) arm(rest)
          else arm(rest)
          return
        }
        void expireActive(generationId)
      }, bounded)
      expiryTimer.unref?.()
    }
    arm(delay)
  }

  async function expireActive(generationId) {
    if (!active || active.generationId !== generationId) return
    const finished = active
    clearExpiryTimer()
    active = null
    lastInfo = { provider: finished.snapshot.provider, model: finished.snapshot.defaultModel }
    try { finished.handle?.() } catch { /* ignore */ }
    try { await credentialStore.deleteModel() } catch { /* ignore */ }
    await restoreSelection(finished.routeName)
  }

  async function removeActive({ restore = true, resetInfo = true } = {}) {
    const finished = active
    clearExpiryTimer()
    active = null
    if (resetInfo) lastInfo = { provider: null, model: null }
    if (!finished) {
      if (restore) savedSelection = null
      return
    }
    try { finished.handle?.() } catch { /* ignore */ }
    try { await credentialStore.deleteModel() } catch { /* ignore */ }
    if (restore) await restoreSelection(finished.routeName)
    else savedSelection = null
  }

  async function writeModelCredential(sessionId, environmentKey, model, token, generationId, revision) {
    await credentialStore.writeModel({
      version: 1,
      environmentKey,
      sessionId,
      generationId,
      provider: model.provider,
      protocol: model.protocol,
      baseUrl: model.baseUrl,
      token,
      expiresAt: model.expiresAt ?? null,
      revision,
    })
  }

  function readCurrentModelRecord() {
    return credentialStore.readModel()
  }

  function newAdapter(routeName, snapshot, generationId) {
    return new OpenAiCompletionsAdapter({
      routeName,
      snapshot,
      generationId,
      readModelRecord: readCurrentModelRecord,
      getAttachments,
      fetchImpl,
      now,
    })
  }

  /**
   * Apply the model portion of a complete validated snapshot.
   * @returns {Promise<{ok: boolean, available: boolean, errorCode?: string}>}
   */
  async function apply({ snapshot, sessionId, environmentKey, revision }) {
    if (disposed) return { ok: false, available: false, errorCode: 'DISPOSED' }
    const model = snapshot?.model ?? null
    const old = active
    if (!model) {
      await removeActive({ restore: true, resetInfo: true })
      lastInfo = { provider: null, model: null }
      return { ok: true, available: false }
    }
    if (!isOpenAiCompletionsModel(model)) {
      await removeActive({ restore: true, resetInfo: false })
      lastInfo = { provider: model.provider, model: model.defaultModel }
      return { ok: true, available: false, unsupported: true }
    }
    const expiresAtMs = model.expiresAt ? Date.parse(model.expiresAt) : null
    if (Number.isFinite(expiresAtMs) && now() >= expiresAtMs) {
      await removeActive({ restore: true, resetInfo: false })
      lastInfo = { provider: model.provider, model: model.defaultModel }
      return { ok: true, available: false, expired: true }
    }
    const llm = typeof getLlm === 'function' ? getLlm() : undefined
    if (!llm || typeof llm.registerAdapter !== 'function') {
      await removeActive({ restore: true, resetInfo: false })
      lastInfo = { provider: model.provider, model: model.defaultModel }
      return { ok: false, available: false, errorCode: 'LLM_UNAVAILABLE' }
    }
    const routeName = modelRouteName(model.provider)
    const sameRoute = Boolean(old && old.routeName === routeName && old.sessionId === sessionId)
    if (old && !sameRoute) {
      await removeActive({ restore: true, resetInfo: false })
    }
    const { token: modelToken, ...modelInfo } = model
    const generationId = randomUUID()
    const adapter = newAdapter(routeName, modelInfo, generationId)
    try {
      await writeModelCredential(sessionId, environmentKey, modelInfo, modelToken, generationId, revision)
    } catch {
      logCode('MODEL_CREDENTIAL_WRITE_FAILED')
      return { ok: false, available: false, errorCode: 'MODEL_CREDENTIAL_WRITE_FAILED' }
    }
    let handle = active?.handle
    let router = active?.router
    if (sameRoute && handle && router) {
      router.setAdapter(adapter)
    } else {
      router = new SwitchableAdapter(adapter)
      try {
        handle = llm.registerAdapter([routeName], router)
      } catch (error) {
        logCode(error?.code || 'MODEL_ROUTE_REGISTER_FAILED')
        try { await credentialStore.deleteModel() } catch { /* ignore */ }
        return { ok: false, available: false, errorCode: error?.code || 'MODEL_ROUTE_REGISTER_FAILED' }
      }
      if (old?.handle) {
        try { old.handle() } catch { /* ignore */ }
      }
    }
    active = {
      sessionId,
      environmentKey,
      revision,
      snapshot: modelInfo,
      routeName,
      generationId,
      adapter,
      router,
      handle,
      expiresAtMs: Number.isFinite(expiresAtMs) ? expiresAtMs : null,
    }
    lastInfo = { provider: modelInfo.provider, model: modelInfo.defaultModel }
    scheduleExpiry(generationId)
    const force = !old || old.sessionId !== sessionId
    await ensureDefaultSelection(routeName, modelInfo.defaultModel, { force, llm })
    return { ok: true, available: true }
  }

  async function clear() {
    await removeActive({ restore: true, resetInfo: true })
    savedSelection = null
    lastInfo = { provider: null, model: null }
  }

  async function dispose() {
    if (disposed) return
    disposed = true
    await clear()
  }

  function state() {
    if (!active) {
      return { available: false, provider: lastInfo.provider, model: lastInfo.model }
    }
    const current = active
    const expired = Boolean(current.expiresAtMs && now() >= current.expiresAtMs)
    if (expired) {
      const snapshot = current.snapshot
      void expireActive(current.generationId)
      return {
        available: false,
        provider: snapshot.provider,
        model: snapshot.defaultModel,
      }
    }
    return {
      available: !expired,
      provider: current.snapshot.provider,
      model: current.snapshot.defaultModel,
    }
  }

  return {
    apply,
    clear,
    dispose,
    state,
    isAvailable: () => Boolean(active && !(active.expiresAtMs && now() >= active.expiresAtMs)),
    activeRouteName: () => active?.routeName ?? null,
    requestTimeoutMs,
  }
}
