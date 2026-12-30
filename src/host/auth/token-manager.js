import { ACCOUNT_ERROR_CODES, isReauthOAuthError } from '../../shared/errors.js'
import { validOAuthRecord } from './records.js'
import { refreshOAuthTokens } from './oauth-client.js'

/** Single-flight refresh and access-token resolution over the OAuth grant record. */
export function createTokenManager({
  credentialStore,
  fetchImpl = fetch,
  now = () => Date.now(),
  requestTimeoutMs = 15_000,
} = {}) {
  let refreshPromise = null
  let refreshSessionId = null

  async function performRefresh(session, expectedRecord, isCurrent) {
    const endpoints = expectedRecord.endpoints || session.endpoints || {}
    let failure = null
    let superseded = false
    let refreshedPayload = null
    try {
      await credentialStore.modifyOAuth(async (current) => {
        if (!current || current.sessionId !== session.sessionId || !isCurrent(session)) {
          superseded = true
          return undefined
        }
        if (current.accessToken !== expectedRecord.accessToken
          && Number.isFinite(current.accessExpiresAt) && current.accessExpiresAt > now() + 1000) {
          refreshedPayload = current
          return undefined
        }
        const result = await refreshOAuthTokens({
          tokenUrl: endpoints.tokenUrl || current.endpoints?.tokenUrl,
          clientId: endpoints.clientId || current.endpoints?.clientId,
          refreshToken: current.refreshToken,
          fetchImpl,
          timeoutMs: requestTimeoutMs,
          signal: session.abort.signal,
        })
        if (!isCurrent(session)) {
          superseded = true
          return undefined
        }
        if (!result.ok) {
          failure = result.failure
          throw Object.assign(new Error('refresh failed'), { refreshFailure: result.failure })
        }
        const at = now()
        const next = {
          ...current,
          accessToken: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          accessExpiresAt: at + result.tokens.expiresIn * 1000,
          refreshExpiresAt: at + result.tokens.refreshExpiresIn * 1000,
          ...(result.tokens.scope === undefined ? {} : { scope: result.tokens.scope }),
        }
        refreshedPayload = next
        return next
      })
    } catch (error) {
      if (!failure) failure = error?.refreshFailure || null
    }
    if (refreshedPayload && refreshedPayload.sessionId === session.sessionId) {
      return { ok: true, accessToken: refreshedPayload.accessToken }
    }
    if (failure) {
      const reauth = isReauthOAuthError(failure.oauthError)
        || failure.status === 401 || failure.status === 403
      return {
        ok: false,
        errorCode: failure.errorCode || 'REFRESH_FAILED',
        reauth,
        retryable: Boolean(failure.retryable),
      }
    }
    if (superseded) return { ok: false, errorCode: ACCOUNT_ERROR_CODES.SESSION_CHANGED, superseded: true }
    return { ok: false, errorCode: 'REFRESH_FAILED', reauth: false, retryable: true }
  }

  function refreshTokens(session, expectedRecord, isCurrent) {
    if (refreshPromise && refreshSessionId === session.sessionId) return refreshPromise
    const promise = performRefresh(session, expectedRecord, isCurrent).finally(() => {
      if (refreshPromise === promise) {
        refreshPromise = null
        refreshSessionId = null
      }
    })
    refreshPromise = promise
    refreshSessionId = session.sessionId
    return promise
  }

  async function getAccessToken(session, { force = false, staleAccessToken = null } = {}, isCurrent) {
    for (let pass = 0; pass < 3; pass++) {
      if (!isCurrent(session)) return { ok: false, code: ACCOUNT_ERROR_CODES.SESSION_CHANGED }
      let record = null
      try { record = await credentialStore.readOAuth() } catch { record = null }
      if (!validOAuthRecord(record) || record.sessionId !== session.sessionId) {
        return { ok: false, code: ACCOUNT_ERROR_CODES.REAUTH_REQUIRED, reauth: true }
      }
      const at = now()
      const skewMs = 30_000
      const fresh = Number.isFinite(record.accessExpiresAt)
        && record.accessExpiresAt - skewMs > at
        && record.accessToken !== staleAccessToken
      if (!force && fresh) return { ok: true, token: record.accessToken }
      if (force && fresh) return { ok: true, token: record.accessToken }
      if (
        typeof record.refreshToken !== 'string' || !record.refreshToken
        || !Number.isFinite(record.refreshExpiresAt) || record.refreshExpiresAt <= at
      ) {
        return { ok: false, code: ACCOUNT_ERROR_CODES.REAUTH_REQUIRED, reauth: true }
      }
      const refreshed = await refreshTokens(session, record, isCurrent)
      if (!isCurrent(session)) return { ok: false, code: ACCOUNT_ERROR_CODES.SESSION_CHANGED }
      if (refreshed.ok) return { ok: true, token: refreshed.accessToken }
      if (refreshed.reauth) {
        return {
          ok: false,
          code: ACCOUNT_ERROR_CODES.REAUTH_REQUIRED,
          reauth: true,
          detail: refreshed.errorCode,
        }
      }
      if (refreshed.superseded || refreshed.errorCode === ACCOUNT_ERROR_CODES.SESSION_CHANGED) continue
      return { ok: false, code: refreshed.errorCode || 'REFRESH_FAILED', reauth: false }
    }
    return { ok: false, code: 'REFRESH_FAILED' }
  }

  /** Detach and return any in-flight refresh (callers may await it during teardown). */
  function reset() {
    const old = refreshPromise
    refreshPromise = null
    refreshSessionId = null
    return old
  }

  return { getAccessToken, reset }
}
