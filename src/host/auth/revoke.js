import { refreshOAuthTokens, revokeSession } from './oauth-client.js'

/**
 * Best-effort session revoke using the stored grant. Valid access tokens are
 * used directly; an expired access token with a still-valid refresh token is
 * refreshed once (without persisting the rotated pair) before calling
 * sessionRevokeUrl. Network failures are reported but never throw.
 */
export async function revokeWithStoredRecord({
  record,
  fetchImpl = fetch,
  timeoutMs = 10_000,
  now = () => Date.now(),
} = {}) {
  if (!record || typeof record !== 'object') return { ok: false, skipped: true }
  const endpoints = record.endpoints && typeof record.endpoints === 'object' ? record.endpoints : {}
  const sessionRevokeUrl = endpoints.sessionRevokeUrl
  const tokenUrl = endpoints.tokenUrl
  const clientId = endpoints.clientId
  const nowMs = now()
  let accessToken = null
  let refreshed = false
  if (typeof record.accessToken === 'string' && record.accessToken.length > 0
    && Number.isFinite(record.accessExpiresAt) && nowMs < record.accessExpiresAt) {
    accessToken = record.accessToken
  } else if (
    typeof record.refreshToken === 'string' && record.refreshToken.length > 0
    && Number.isFinite(record.refreshExpiresAt) && nowMs < record.refreshExpiresAt
    && typeof tokenUrl === 'string' && tokenUrl && typeof clientId === 'string' && clientId
  ) {
    const refreshedResult = await refreshOAuthTokens({
      tokenUrl,
      clientId,
      refreshToken: record.refreshToken,
      fetchImpl,
      timeoutMs,
    })
    if (refreshedResult.ok) {
      accessToken = refreshedResult.tokens.accessToken
      refreshed = true
    }
  }
  if (!accessToken) return { ok: false, skipped: true, refreshed }
  if (typeof sessionRevokeUrl !== 'string' || !sessionRevokeUrl) {
    return { ok: false, skipped: true, refreshed }
  }
  const result = await revokeSession({
    sessionRevokeUrl,
    accessToken,
    fetchImpl,
    timeoutMs,
  })
  return { ...result, refreshed }
}
