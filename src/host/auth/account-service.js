import { randomUUID } from 'node:crypto'

import { buildAuthorizationUrl, uiLocalesFromAcceptLanguage } from '../../shared/oauth.js'
import { ACCOUNT_ERROR_CODES, accountCodeFromOAuthError } from '../../shared/errors.js'
import { isLoopbackHost } from '../../shared/url-policy.js'
import { OAUTH_CALLBACK_PATH, registerCallbackListener } from './callback.js'
import { createCredentialStore } from './credential-store.js'
import { createPkcePair, createOAuthState } from './pkce.js'
import { exchangeAuthorizationCode, fetchEntitlements } from './oauth-client.js'
import { revokeWithStoredRecord } from './revoke.js'
import { normalizeAccount, mapAuthFailure, validOAuthRecord } from './records.js'
import { createTokenManager } from './token-manager.js'
import { createModelRuntime } from '../model/model-runtime.js'
import { createMcpRuntime } from '../mcp/mcp-runtime.js'
import { createSkillRuntime } from '../skills/skill-runtime.js'
import { createEntitlementService } from '../sync/entitlement-service.js'

export class AccountError extends Error {
  constructor(code, status = 400) {
    super(code)
    this.name = 'AccountError'
    this.code = code
    this.status = status
  }
}

/**
 * Single-account OAuth lifecycle for the plugin: login attempts, credential
 * refresh, entitlement sync, logout and local teardown.
 */
export function createAccountService(options = {}) {
  const {
    resolveRuntimeConfig,
    getEnvironmentKey,
    getOrigin,
    onWebRequest,
    fetchImpl = fetch,
    now = () => Date.now(),
    logger,
    attemptTimeoutMs = 10 * 60 * 1000,
    requestTimeoutMs = 15_000,
    syncTimeoutMs = 20_000,
    revokeTimeoutMs = 10_000,
  } = options
  const timers = options.timers ?? {
    setTimeout: (...args) => globalThis.setTimeout(...args),
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
  }
  const credentialStore = options.credentialStore ?? createCredentialStore({
    credentials: options.credentials,
    getCredentials: options.getCredentials,
  })
  const tokenManager = createTokenManager({ credentialStore, fetchImpl, now, requestTimeoutMs })
  const modelRuntime = options.modelRuntime ?? createModelRuntime({
    getLlm: options.getLlm,
    getDefaultModel: options.getDefaultModel,
    credentialStore,
    getAttachments: options.getAttachments,
    fetchImpl,
    now,
    logger,
    requestTimeoutMs,
  })
  const mcpRuntime = options.mcpRuntime ?? createMcpRuntime({
    getMcpManager: options.getMcpManager,
    credentialStore,
    logger,
  })
  const skillRuntime = options.skillRuntime ?? createSkillRuntime({
    getSkills: options.getSkills,
    logger,
  })
  const coordinator = options.coordinator ?? createEntitlementService({
    modelRuntime,
    mcpRuntime,
    skillRuntime,
    now,
    logger,
  })

  let disposed = false
  let initialized = false
  let initPromise = null
  let generation = 0
  let active = null
  let attempt = null
  let attemptSeq = 0
  let phase = 'signed-out'
  let account = null
  let syncStatus = 'idle'
  let syncErrorCode = null
  let syncTimer = null
  let syncPromise = null
  let syncIntervalSeconds = 300
  let retryDelayOverride = null
  let lastAcceptLanguage = ''

  function logCode(code) {
    logger?.warn?.(`[dsh-customizer] account (${code || 'error'})`)
  }

  function later(fn, ms) {
    const handle = timers.setTimeout(fn, Math.max(0, Math.floor(ms)))
    handle?.unref?.()
    return handle
  }

  function cancelLater(handle) {
    if (handle !== null && handle !== undefined) timers.clearTimeout(handle)
  }

  function environmentKey() {
    try {
      const value = typeof getEnvironmentKey === 'function' ? getEnvironmentKey() : ''
      return typeof value === 'string' ? value : ''
    } catch {
      return ''
    }
  }

  function isCurrentSession(session) {
    return Boolean(
      session
      && active === session
      && session.generation === generation
      && !session.abort.signal.aborted
      && !disposed,
    )
  }

  function isCurrentAttempt(att) {
    return Boolean(
      att
      && attempt === att
      && !att.abort.signal.aborted
      && att.sessionGeneration === generation
      && (att.phase === 'pending' || att.phase === 'exchanging'),
    )
  }

  function buildState() {
    const coordinate = coordinator.getState()
    const model = modelRuntime.state()
    const accountOut = account
      ? {
          id: account.id,
          displayName: account.displayName,
          ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}),
        }
      : null
    return {
      phase,
      account: accountOut,
      sync: {
        status: syncStatus,
        revision: coordinate.revision ?? null,
        lastSuccessAt: coordinate.lastSuccessAt ?? null,
        errorCode: syncErrorCode,
      },
      model: {
        available: Boolean(model?.available),
        provider: model?.provider ?? null,
        model: model?.model ?? null,
      },
      mcpServers: mcpRuntime.getState().map((entry) => ({ id: entry.id, status: entry.status })),
      skills: skillRuntime.getState().map((entry) => ({ name: entry.name, version: entry.version })),
    }
  }

  function clearSyncTimer() {
    if (syncTimer !== null) {
      cancelLater(syncTimer)
      syncTimer = null
    }
  }

  function dropAttempt(att, outcome) {
    if (!att || attempt !== att) return
    attempt = null
    att.phase = outcome
    try { att.abort.abort() } catch { /* ignore */ }
    try { att.listener?.dispose?.() } catch { /* ignore */ }
    if (att.timer !== null && att.timer !== undefined) {
      cancelLater(att.timer)
      att.timer = null
    }
    if (phase !== 'authorizing') return
    if (active) {
      phase = 'authorized'
      return
    }
    if (outcome === 'timeout') {
      phase = 'error'
      syncStatus = 'error'
      syncErrorCode = ACCOUNT_ERROR_CODES.AUTH_TIMEOUT
    } else {
      phase = 'signed-out'
      syncStatus = 'idle'
      syncErrorCode = null
      retryDelayOverride = null
    }
  }

  function failAttempt(att, code) {
    if (attempt !== att) return
    attempt = null
    att.phase = 'failed'
    try { att.listener?.dispose?.() } catch { /* ignore */ }
    if (att.timer !== null && att.timer !== undefined) {
      cancelLater(att.timer)
      att.timer = null
    }
    try { att.abort.abort() } catch { /* ignore */ }
    if (active) {
      phase = 'authorized'
      return
    }
    phase = 'error'
    syncStatus = 'error'
    syncErrorCode = code || ACCOUNT_ERROR_CODES.AUTH_FAILED
  }

  function timeoutAttempt(att) {
    if (attempt !== att) return
    dropAttempt(att, 'timeout')
  }

  async function ensureInitialized() {
    if (initialized) return
    if (!initPromise) {
      initPromise = initialize()
        .catch((error) => {
          // A service may still be mounting during DSH startup (for example
          // credentials). Do not turn a transient read failure into a
          // permanent signed-out state; the next state read retries.
          logCode(error?.code || 'INIT_FAILED')
        })
        .finally(() => {
          initPromise = null
        })
    }
    await initPromise
  }

  async function initialize() {
    const env = environmentKey()
    const record = await credentialStore.readOAuth()
    if (disposed) {
      initialized = true
      return
    }
    if (record) {
      if (!validOAuthRecord(record) || record.environmentKey !== env) {
        if (validOAuthRecord(record)) {
          try {
            await revokeWithStoredRecord({ record, fetchImpl, timeoutMs: revokeTimeoutMs, now })
          } catch { /* local cleanup continues */ }
        }
        try { await credentialStore.deleteOAuth() } catch { /* ignore */ }
        try { await credentialStore.deleteModel() } catch { /* ignore */ }
        for (const ref of Array.isArray(record.mcpRefs) ? record.mcpRefs : []) {
          try { await credentialStore.unsetSecret(ref) } catch { /* ignore */ }
        }
      } else {
        const restoredAccount = normalizeAccount(record.account)
        const session = {
          sessionId: record.sessionId,
          generation: ++generation,
          environmentKey: record.environmentKey,
          endpoints: {
            tokenUrl: record.endpoints.tokenUrl,
            sessionRevokeUrl: record.endpoints.sessionRevokeUrl,
            revocationUrl: record.endpoints.revocationUrl || '',
            clientId: record.endpoints.clientId,
          },
          abort: new AbortController(),
          mcpRefs: Array.isArray(record.mcpRefs) ? [...record.mcpRefs] : [],
        }
        active = session
        account = restoredAccount
        phase = 'authorized'
        syncStatus = 'idle'
        syncErrorCode = null
      }
    }
    initialized = true
    if (active && !disposed) {
      const started = syncInternal('startup', lastAcceptLanguage)
      started.catch(() => {})
    }
  }

  async function touchOAuthRecord(session, mutate) {
    try {
      await credentialStore.modifyOAuth((current) => {
        if (!current || current.sessionId !== session.sessionId) return undefined
        return mutate(current)
      })
    } catch (error) {
      logCode(error?.code || 'OAUTH_RECORD_UPDATE_FAILED')
    }
  }

  async function start({ acceptLanguage = '' } = {}) {
    await ensureInitialized()
    if (disposed) throw new AccountError('DISPOSED', 503)
    if (attempt) dropAttempt(attempt, 'superseded')
    let config
    try {
      config = await resolveRuntimeConfig(acceptLanguage)
    } catch (error) {
      config = { ok: false, code: error?.code || 'AUTH_CONFIG_MISSING' }
    }
    if (!config || !config.ok || !config.clientId || !config.authorizationUrl
      || !config.tokenUrl || !config.sessionRevokeUrl || !config.revocationUrl || !config.entitlementsUrl) {
      throw new AccountError(config?.code || ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING, 400)
    }
    // A concurrent start may have installed an attempt while config was loading.
    if (attempt) dropAttempt(attempt, 'superseded')
    let origin
    try {
      origin = new URL(String(getOrigin?.() || ''))
    } catch {
      throw new AccountError(ACCOUNT_ERROR_CODES.CALLBACK_ORIGIN_INVALID, 400)
    }
    if (!['http:', 'https:'].includes(origin.protocol) || !isLoopbackHost(origin.hostname)) {
      throw new AccountError(ACCOUNT_ERROR_CODES.CALLBACK_ORIGIN_INVALID, 400)
    }
    const callbackOrigin = origin.origin
    const callbackUrl = new URL(OAUTH_CALLBACK_PATH, callbackOrigin).href
    const pkce = createPkcePair()
    const state = createOAuthState()
    const built = buildAuthorizationUrl({
      authorizationUrl: config.authorizationUrl,
      clientId: config.clientId,
      redirectUri: callbackUrl,
      state,
      codeChallenge: pkce.challenge,
      scopes: Array.isArray(config.scopes) ? config.scopes : [],
      uiLocales: uiLocalesFromAcceptLanguage(acceptLanguage),
    })
    if (!built.ok) throw new AccountError(built.code || ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING, 400)
    const att = {
      id: ++attemptSeq,
      sessionGeneration: generation,
      state,
      verifier: pkce.verifier,
      challenge: pkce.challenge,
      redirectUri: callbackUrl,
      callbackOrigin,
      config: {
        clientId: config.clientId,
        tokenUrl: config.tokenUrl,
        revocationUrl: config.revocationUrl,
        sessionRevokeUrl: config.sessionRevokeUrl,
        entitlementsUrl: config.entitlementsUrl,
        serviceUrl: config.serviceUrl || '',
        trustedOrigins: Array.isArray(config.trustedOrigins) ? [...config.trustedOrigins] : [],
        manual: Boolean(config.manual),
        scopes: Array.isArray(config.scopes) ? [...config.scopes] : [],
      },
      abort: new AbortController(),
      expiresAt: now() + attemptTimeoutMs,
      phase: 'pending',
      listener: null,
      timer: null,
    }
    attempt = att
    try {
      att.listener = registerCallbackListener({
        onWebRequest,
        callbackOrigin,
        callbackPath: OAUTH_CALLBACK_PATH,
        state,
        acceptLanguage,
        brandName: config.brandName || '',
        signal: att.abort.signal,
        isCurrent: () => attempt === att && !att.abort.signal.aborted
          && att.sessionGeneration === generation && att.phase === 'pending',
        onResult: (result) => handleCallback(att, result),
      })
    } catch (error) {
      attempt = null
      throw new AccountError(error?.code || ACCOUNT_ERROR_CODES.CALLBACK_ORIGIN_INVALID, 400)
    }
    att.timer = later(() => timeoutAttempt(att), attemptTimeoutMs)
    phase = 'authorizing'
    if (!active) {
      syncStatus = 'idle'
      syncErrorCode = null
      retryDelayOverride = null
    }
    return built.url
  }

  async function handleCallback(att, result) {
    if (attempt !== att || att.abort.signal.aborted || att.phase !== 'pending'
      || att.sessionGeneration !== generation) {
      return { ok: false, code: ACCOUNT_ERROR_CODES.AUTH_CANCELLED }
    }
    att.phase = 'exchanging'
    if (att.timer !== null && att.timer !== undefined) {
      cancelLater(att.timer)
      att.timer = null
    }
    if (result.error) {
      const code = accountCodeFromOAuthError(result.error)
      failAttempt(att, code)
      return { ok: false, code }
    }
    const exchanged = await exchangeAuthorizationCode({
      tokenUrl: att.config.tokenUrl,
      clientId: att.config.clientId,
      code: result.code,
      redirectUri: att.redirectUri,
      codeVerifier: att.verifier,
      fetchImpl,
      timeoutMs: requestTimeoutMs,
      signal: att.abort.signal,
    })
    if (attempt !== att || att.abort.signal.aborted || att.phase !== 'exchanging'
      || att.sessionGeneration !== generation) {
      return { ok: false, code: ACCOUNT_ERROR_CODES.AUTH_CANCELLED }
    }
    if (!exchanged.ok) {
      const code = mapAuthFailure(exchanged.failure)
      failAttempt(att, code)
      return { ok: false, code }
    }
    let oldRecord = null
    try { oldRecord = await credentialStore.readOAuth() } catch { oldRecord = null }
    if (attempt !== att || att.abort.signal.aborted || att.phase !== 'exchanging'
      || att.sessionGeneration !== generation) {
      return { ok: false, code: ACCOUNT_ERROR_CODES.AUTH_CANCELLED }
    }
    const createdAt = now()
    const sessionId = randomUUID()
    const endpoints = {
      tokenUrl: att.config.tokenUrl,
      sessionRevokeUrl: att.config.sessionRevokeUrl,
      revocationUrl: att.config.revocationUrl,
      clientId: att.config.clientId,
    }
    const payload = {
      version: 1,
      environmentKey: environmentKey(),
      sessionId,
      endpoints,
      accessToken: exchanged.tokens.accessToken,
      refreshToken: exchanged.tokens.refreshToken,
      accessExpiresAt: createdAt + exchanged.tokens.expiresIn * 1000,
      refreshExpiresAt: createdAt + exchanged.tokens.refreshExpiresIn * 1000,
      scope: exchanged.tokens.scope ?? att.config.scopes.join(' '),
      account: null,
      mcpRefs: [],
      createdAt: new Date(createdAt).toISOString(),
    }
    try {
      await credentialStore.writeOAuth(payload)
    } catch (error) {
      logCode(error?.code || 'AUTH_STORAGE')
      failAttempt(att, ACCOUNT_ERROR_CODES.AUTH_STORAGE)
      return { ok: false, code: ACCOUNT_ERROR_CODES.AUTH_STORAGE }
    }
    if (attempt !== att || att.abort.signal.aborted || att.phase !== 'exchanging'
      || att.sessionGeneration !== generation) {
      try {
        const current = await credentialStore.readOAuth()
        if (current?.sessionId === sessionId) await credentialStore.deleteOAuth()
      } catch { /* ignore */ }
      return { ok: false, code: ACCOUNT_ERROR_CODES.AUTH_CANCELLED }
    }
    attempt = null
    att.phase = 'done'
    try { att.listener?.dispose?.() } catch { /* ignore */ }
    clearSyncTimer()
    const previous = active
    if (previous) {
      try { previous.abort.abort() } catch { /* ignore */ }
    }
    syncPromise = null
    tokenManager.reset()
    const oldRefs = Array.isArray(oldRecord?.mcpRefs) ? oldRecord.mcpRefs : []
    await coordinator.clear({ extraRefs: oldRefs })
    generation++
    active = {
      sessionId,
      generation,
      environmentKey: payload.environmentKey,
      endpoints,
      abort: new AbortController(),
      mcpRefs: [],
    }
    account = null
    phase = 'authorized'
    syncStatus = 'idle'
    syncErrorCode = null
    retryDelayOverride = null
    const started = syncInternal('login', lastAcceptLanguage)
    started.catch(() => {})
    return { ok: true }
  }

  async function invalidateSession(session, { code, environmentMismatch = false } = {}) {
    if (!isCurrentSession(session)) return
    clearSyncTimer()
    tokenManager.reset()
    let record = null
    try { record = await credentialStore.readOAuth() } catch { record = null }
    if (!isCurrentSession(session)) return
    if (environmentMismatch && record) {
      try {
        await revokeWithStoredRecord({ record, fetchImpl, timeoutMs: revokeTimeoutMs, now })
      } catch { /* local cleanup continues */ }
    }
    if (!isCurrentSession(session)) return
    generation++
    try { session.abort.abort() } catch { /* ignore */ }
    active = null
    const extraRefs = Array.isArray(record?.mcpRefs) ? record.mcpRefs : []
    await coordinator.clear({ extraRefs })
    try { await credentialStore.deleteOAuth() } catch { /* ignore */ }
    try { await credentialStore.deleteModel() } catch { /* ignore */ }
    if (environmentMismatch) {
      account = null
      phase = 'signed-out'
      syncStatus = 'idle'
      syncErrorCode = null
    } else {
      phase = 'error'
      syncStatus = 'error'
      syncErrorCode = code || ACCOUNT_ERROR_CODES.REAUTH_REQUIRED
    }
    retryDelayOverride = null
  }

  function markSyncError(code, retryAfterSeconds) {
    syncStatus = 'error'
    syncErrorCode = code || 'SYNC_FAILED'
    if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
      retryDelayOverride = retryAfterSeconds
    }
  }

  async function runSync(session, trigger, acceptLanguage) {
    if (!isCurrentSession(session)) return
    lastAcceptLanguage = acceptLanguage
    if (session.environmentKey !== environmentKey()) {
      await invalidateSession(session, { environmentMismatch: true })
      return
    }
    let config
    try {
      config = await resolveRuntimeConfig(acceptLanguage)
    } catch (error) {
      config = { ok: false, code: error?.code || 'CONFIG_UNAVAILABLE' }
    }
    if (!isCurrentSession(session)) return
    if (!config || !config.ok) {
      markSyncError(config?.code || ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING)
      return
    }
    const interval = Number(config.intervalSeconds)
    if (Number.isFinite(interval) && interval > 0) syncIntervalSeconds = interval
    let retried = false
    let force = false
    let stale = null
    while (true) {
      const tokenResult = await tokenManager.getAccessToken(session, { force, staleAccessToken: stale }, isCurrentSession)
      if (!isCurrentSession(session)) return
      if (!tokenResult.ok) {
        if (tokenResult.reauth) {
          await invalidateSession(session, { code: ACCOUNT_ERROR_CODES.REAUTH_REQUIRED })
          return
        }
        if (tokenResult.code === ACCOUNT_ERROR_CODES.SESSION_CHANGED) return
        markSyncError(tokenResult.code || 'REFRESH_FAILED')
        return
      }
      const fetched = await fetchEntitlements({
        entitlementsUrl: config.entitlementsUrl,
        accessToken: tokenResult.token,
        acceptLanguage,
        serviceUrl: config.serviceUrl || '',
        trustedOrigins: Array.isArray(config.trustedOrigins) ? config.trustedOrigins : [],
        manual: Boolean(config.manual),
        fetchImpl,
        timeoutMs: syncTimeoutMs,
        signal: session.abort.signal,
      })
      if (!isCurrentSession(session)) return
      if (fetched.ok) {
        const applied = await coordinator.applySnapshot(fetched.snapshot, {
          sessionId: session.sessionId,
          environmentKey: session.environmentKey,
        })
        if (!isCurrentSession(session)) return
        if (applied.relation !== 'stale') {
          account = normalizeAccount(fetched.snapshot.user)
          if (applied.applied) {
            const refs = mcpRuntime.credentialRefs()
            session.mcpRefs = refs
            await touchOAuthRecord(session, (current) => ({
              ...current,
              account,
              mcpRefs: refs,
            }))
            if (!isCurrentSession(session)) return
          }
          syncStatus = 'idle'
          syncErrorCode = null
        } else {
          syncStatus = 'idle'
          syncErrorCode = null
        }
        return
      }
      const failure = fetched.failure || {}
      const code = failure.errorCode || 'SYNC_FAILED'
      if (failure.status === 401 || code === 'INVALID_TOKEN' || code === 'TOKEN_EXPIRED') {
        if (!retried) {
          retried = true
          force = true
          stale = tokenResult.token
          continue
        }
        await invalidateSession(session, { code: ACCOUNT_ERROR_CODES.REAUTH_REQUIRED })
        return
      }
      if (code === ACCOUNT_ERROR_CODES.ACCOUNT_DISABLED || code === ACCOUNT_ERROR_CODES.ACCOUNT_LEFT) {
        await invalidateSession(session, { code })
        return
      }
      if (code === ACCOUNT_ERROR_CODES.INSUFFICIENT_SCOPE) {
        markSyncError(code)
        return
      }
      markSyncError(code, failure.retryAfterSeconds)
      return
    }
  }

  function scheduleNextSync() {
    clearSyncTimer()
    if (!active || disposed) return
    const override = retryDelayOverride
    retryDelayOverride = null
    const seconds = Number.isFinite(override) && override > 0
      ? override
      : (Number.isFinite(syncIntervalSeconds) && syncIntervalSeconds > 0 ? syncIntervalSeconds : 300)
    const delayMs = Math.max(1, Math.round(seconds * 1000))
    syncTimer = later(() => {
      syncTimer = null
      if (active && !disposed) {
        const started = syncInternal('interval', lastAcceptLanguage)
        started.catch(() => {})
      }
    }, delayMs)
  }

  function syncInternal(trigger, acceptLanguage = '') {
    if (syncPromise) return syncPromise
    if (!active || disposed) return Promise.resolve()
    const session = active
    clearSyncTimer()
    syncStatus = 'syncing'
    syncErrorCode = null
    retryDelayOverride = null
    const promise = (async () => {
      try {
        await runSync(session, trigger, acceptLanguage)
      } catch (error) {
        if (isCurrentSession(session)) markSyncError(error?.code || 'SYNC_FAILED')
        logCode(error?.code || 'SYNC_FAILED')
      } finally {
        if (syncPromise === promise) syncPromise = null
        if (isCurrentSession(session) && !disposed) scheduleNextSync()
      }
    })()
    syncPromise = promise
    return promise
  }

  async function sync({ acceptLanguage = '' } = {}) {
    await ensureInitialized()
    if (disposed || !active) return buildState()
    await syncInternal('manual', acceptLanguage)
    return buildState()
  }

  async function cancel() {
    await ensureInitialized()
    if (attempt) dropAttempt(attempt, 'cancelled')
    return buildState()
  }

  async function logout() {
    await ensureInitialized()
    if (attempt) dropAttempt(attempt, 'cancelled')
    clearSyncTimer()
    const session = active
    let record = null
    try { record = await credentialStore.readOAuth() } catch { record = null }
    if (session) {
      generation++
      try { session.abort.abort() } catch { /* ignore */ }
    }
    const oldSync = syncPromise
    const oldRefresh = tokenManager.reset()
    syncPromise = null
    try { await oldSync } catch { /* ignore */ }
    try { await oldRefresh } catch { /* ignore */ }
    if (session && active && active !== session) return buildState()
    let latest = null
    try { latest = await credentialStore.readOAuth() } catch { latest = null }
    const target = latest || record
    if (target) {
      try {
        await revokeWithStoredRecord({ record: target, fetchImpl, timeoutMs: revokeTimeoutMs, now })
      } catch { /* local cleanup continues */ }
    }
    const extraRefs = Array.isArray(target?.mcpRefs)
      ? target.mcpRefs
      : (Array.isArray(record?.mcpRefs) ? record.mcpRefs : [])
    active = null
    await coordinator.clear({ extraRefs })
    try { await credentialStore.deleteOAuth() } catch { /* ignore */ }
    try { await credentialStore.deleteModel() } catch { /* ignore */ }
    account = null
    phase = 'signed-out'
    syncStatus = 'idle'
    syncErrorCode = null
    retryDelayOverride = null
    return buildState()
  }

  async function dispose() {
    if (disposed) return
    disposed = true
    await initPromise?.catch?.(() => undefined)
    if (attempt) dropAttempt(attempt, 'cancelled')
    clearSyncTimer()
    const session = active
    if (session) {
      generation++
      try { session.abort.abort() } catch { /* ignore */ }
    }
    const oldSync = syncPromise
    const oldRefresh = tokenManager.reset()
    syncPromise = null
    try { await oldSync } catch { /* ignore */ }
    try { await oldRefresh } catch { /* ignore */ }
    let latest = null
    try { latest = await credentialStore.readOAuth() } catch { latest = null }
    const extraRefs = Array.isArray(latest?.mcpRefs) ? latest.mcpRefs : []
    active = null
    try { await coordinator.clear({ extraRefs }) } catch { /* ignore */ }
    // DSH calls dispose on quit and plugin reload too. Keep the OAuth grant so
    // the next launch restores the signed-in account; explicit logout still
    // revokes and deletes it.
    account = null
    phase = 'signed-out'
    syncStatus = 'idle'
    syncErrorCode = null
    await Promise.allSettled([
      Promise.resolve(modelRuntime.dispose?.()),
      Promise.resolve(mcpRuntime.dispose?.()),
      Promise.resolve(skillRuntime.dispose?.()),
    ])
  }

  return {
    init: ensureInitialized,
    start,
    cancel,
    logout,
    sync,
    dispose,
    getState: async () => {
      await ensureInitialized()
      return buildState()
    },
    state: async () => {
      await ensureInitialized()
      return buildState()
    },
  }
}
