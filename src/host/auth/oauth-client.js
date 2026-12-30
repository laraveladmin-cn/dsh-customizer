import {
  ACCOUNT_ERROR_CODES,
  accountCodeFromOAuthError,
} from '../../shared/errors.js'
import { validateEntitlements, MAX_ENTITLEMENTS_BYTES } from '../../shared/entitlements.js'
import { oauthErrorName, validateTokenResponse } from '../../shared/oauth.js'

const TOKEN_RESPONSE_LIMIT = 16 * 1024

async function readBounded(response, limit) {
  const declared = Number(response.headers?.get?.('content-length'))
  if (Number.isFinite(declared) && declared > limit) {
    const error = new Error('response too large')
    error.code = 'RESPONSE_TOO_LARGE'
    throw error
  }
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader()
    const chunks = []
    let total = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = Buffer.from(value)
        total += chunk.length
        if (total > limit) {
          try { await reader.cancel() } catch { /* ignore */ }
          const error = new Error('response too large')
          error.code = 'RESPONSE_TOO_LARGE'
          throw error
        }
        chunks.push(chunk)
      }
    } finally {
      try { reader.releaseLock?.() } catch { /* ignore */ }
    }
    return Buffer.concat(chunks)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.length > limit) {
    const error = new Error('response too large')
    error.code = 'RESPONSE_TOO_LARGE'
    throw error
  }
  return buffer
}

async function fetchWithTimeout(fetchImpl, url, init, { timeoutMs = 15_000, signal } = {}) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal })
    return { ok: true, response }
  } catch {
    if (signal?.aborted) return { ok: false, failure: { errorCode: 'ABORTED', retryable: false, status: 0 } }
    if (timedOut) return { ok: false, failure: { errorCode: ACCOUNT_ERROR_CODES.TIMEOUT, retryable: true, status: 0 } }
    return { ok: false, failure: { errorCode: ACCOUNT_ERROR_CODES.NETWORK_ERROR, retryable: true, status: 0 } }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener?.('abort', onAbort)
  }
}

async function parseJsonResponse(response, { limit, cacheErrorCode, invalidCode, kind, requireNoStore = true }) {
  if (response.status >= 300 && response.status < 400) {
    return { ok: false, failure: { errorCode: 'REDIRECT_NOT_ALLOWED', retryable: false, status: response.status } }
  }
  if (!response.ok) {
    let oauthError = null
    let envelopeCode = null
    let retryable = response.status === 429 || response.status >= 500
    let retryAfterSeconds
    try {
      const buffer = await readBounded(response, Math.min(limit, 64 * 1024))
      const parsed = JSON.parse(buffer.toString('utf8'))
      oauthError = oauthErrorName(parsed)
      if (parsed && typeof parsed === 'object' && parsed.error && typeof parsed.error === 'object') {
        if (typeof parsed.error.code === 'string') envelopeCode = parsed.error.code
        if (typeof parsed.error.retryable === 'boolean') retryable = parsed.error.retryable
        if (Number.isInteger(parsed.error.retryAfterSeconds) && parsed.error.retryAfterSeconds > 0) {
          retryAfterSeconds = parsed.error.retryAfterSeconds
        }
      }
    } catch { /* body is diagnostic only */ }
    if (retryAfterSeconds === undefined) {
      const header = Number(response.headers?.get?.('retry-after'))
      if (Number.isInteger(header) && header > 0) retryAfterSeconds = header
    }
    const headerCode = response.headers?.get?.('oauth-error')
    oauthError = oauthError || (typeof headerCode === 'string' && headerCode ? headerCode : null)
    const errorCode = kind === 'token'
      ? (oauthError ? accountCodeFromOAuthError(oauthError) : envelopeCode || `HTTP_${response.status}`)
      : (envelopeCode || defaultEnvelopeCode(response.status))
    return {
      ok: false,
      failure: {
        errorCode,
        oauthError,
        envelopeCode,
        retryable,
        status: response.status,
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      },
    }
  }
  const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase()
  if (!contentType.includes('json')) {
    return { ok: false, failure: { errorCode: invalidCode, retryable: false, status: response.status } }
  }
  if (kind !== 'revoke' && requireNoStore) {
    const cacheControl = String(response.headers?.get?.('cache-control') || '').toLowerCase()
    if (!cacheControl.includes('no-store')) {
      return {
        ok: false,
        failure: {
          errorCode: cacheErrorCode || 'CACHE_CONTROL_REQUIRED',
          retryable: false,
          status: response.status,
        },
      }
    }
  }
  let buffer
  try {
    buffer = await readBounded(response, limit)
  } catch (error) {
    if (error?.code === 'RESPONSE_TOO_LARGE') {
      return {
        ok: false,
        failure: {
          errorCode: kind === 'entitlements' ? ACCOUNT_ERROR_CODES.ENTITLEMENTS_TOO_LARGE : 'TOKEN_RESPONSE_INVALID',
          retryable: false,
          status: response.status,
        },
      }
    }
    return { ok: false, failure: { errorCode: invalidCode, retryable: true, status: response.status } }
  }
  try {
    return { ok: true, json: JSON.parse(buffer.toString('utf8')), status: response.status }
  } catch {
    return { ok: false, failure: { errorCode: invalidCode, retryable: false, status: response.status } }
  }
}

function defaultEnvelopeCode(status) {
  if (status === 401) return 'INVALID_TOKEN'
  if (status === 403) return 'FORBIDDEN'
  if (status === 429) return ACCOUNT_ERROR_CODES.RATE_LIMITED
  if (status === 503) return ACCOUNT_ERROR_CODES.SERVICE_UNAVAILABLE
  if (status >= 500) return 'INTERNAL_ERROR'
  return `HTTP_${status}`
}

async function tokenRequest({
  tokenUrl,
  fields,
  fetchImpl = fetch,
  timeoutMs = 15_000,
  signal,
}) {
  if (typeof tokenUrl !== 'string' || !tokenUrl) {
    return { ok: false, failure: { errorCode: ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING, retryable: false, status: 0 } }
  }
  const body = new URLSearchParams(fields).toString()
  const sent = await fetchWithTimeout(fetchImpl, tokenUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
    },
    body,
  }, { timeoutMs, signal })
  if (!sent.ok) return { ok: false, failure: sent.failure }
  const parsed = await parseJsonResponse(sent.response, {
    limit: TOKEN_RESPONSE_LIMIT,
    cacheErrorCode: 'TOKEN_CACHE_CONTROL',
    invalidCode: 'TOKEN_RESPONSE_INVALID',
    kind: 'token',
  })
  if (!parsed.ok) return parsed
  const validated = validateTokenResponse(parsed.json)
  if (!validated.ok) {
    return {
      ok: false,
      failure: {
        errorCode: 'TOKEN_RESPONSE_INVALID',
        field: validated.field,
        retryable: false,
        status: parsed.status,
      },
    }
  }
  return { ok: true, tokens: validated.tokens }
}

export function exchangeAuthorizationCode({
  tokenUrl,
  clientId,
  code,
  redirectUri,
  codeVerifier,
  fetchImpl = fetch,
  timeoutMs,
  signal,
}) {
  return tokenRequest({
    tokenUrl,
    fields: {
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: codeVerifier,
    },
    fetchImpl,
    timeoutMs,
    signal,
  })
}

export function refreshOAuthTokens({
  tokenUrl,
  clientId,
  refreshToken,
  fetchImpl = fetch,
  timeoutMs,
  signal,
}) {
  return tokenRequest({
    tokenUrl,
    fields: {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
    },
    fetchImpl,
    timeoutMs,
    signal,
  })
}

export async function revokeSession({
  sessionRevokeUrl,
  accessToken,
  fetchImpl = fetch,
  timeoutMs = 15_000,
  signal,
} = {}) {
  if (typeof sessionRevokeUrl !== 'string' || !sessionRevokeUrl || !accessToken) {
    return { ok: false, errorCode: ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING, status: 0 }
  }
  const sent = await fetchWithTimeout(fetchImpl, sessionRevokeUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${accessToken}`,
    },
  }, { timeoutMs, signal })
  if (!sent.ok) return { ok: false, errorCode: sent.failure.errorCode, status: sent.failure.status }
  const response = sent.response
  if (response.status === 200 || response.status === 204) {
    return { ok: true, status: response.status }
  }
  let code = defaultEnvelopeCode(response.status)
  try {
    const buffer = await readBounded(response, 64 * 1024)
    const parsed = JSON.parse(buffer.toString('utf8'))
    if (typeof parsed?.error?.code === 'string') code = parsed.error.code
  } catch { /* ignore */ }
  return { ok: false, status: response.status, errorCode: code }
}

export async function fetchEntitlements({
  entitlementsUrl,
  accessToken,
  acceptLanguage = '',
  serviceUrl = '',
  trustedOrigins = [],
  manual = false,
  fetchImpl = fetch,
  timeoutMs = 20_000,
  signal,
  requireNoStore = true,
} = {}) {
  if (typeof entitlementsUrl !== 'string' || !entitlementsUrl) {
    return { ok: false, failure: { errorCode: ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING, retryable: false, status: 0 } }
  }
  const sent = await fetchWithTimeout(fetchImpl, entitlementsUrl, {
    method: 'GET',
    redirect: 'manual',
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${accessToken}`,
      ...(acceptLanguage ? { 'accept-language': acceptLanguage } : {}),
    },
  }, { timeoutMs, signal })
  if (!sent.ok) return { ok: false, failure: sent.failure }
  const response = sent.response
  if (response.headers && requireNoStore === false) {
    // explicit opt-out only for tests that assert schema handling separately
  }
  const parsed = await parseJsonResponse(response, {
    limit: MAX_ENTITLEMENTS_BYTES,
    cacheErrorCode: ACCOUNT_ERROR_CODES.ENTITLEMENTS_CACHE_CONTROL,
    invalidCode: ACCOUNT_ERROR_CODES.ENTITLEMENTS_INVALID,
    kind: 'entitlements',
    requireNoStore,
  })
  if (!parsed.ok) return { ok: false, failure: parsed.failure }
  const validated = validateEntitlements(parsed.json, { serviceUrl, trustedOrigins, manual })
  if (!validated.ok) {
    return {
      ok: false,
      failure: {
        errorCode: validated.code === 'ENTITLEMENTS_INVALID_FIELD'
          ? ACCOUNT_ERROR_CODES.ENTITLEMENTS_INVALID_FIELD
          : validated.code || ACCOUNT_ERROR_CODES.ENTITLEMENTS_INVALID,
        field: validated.field,
        retryable: false,
        status: parsed.status,
      },
    }
  }
  return { ok: true, snapshot: validated.snapshot, status: parsed.status }
}

export { readBounded }
