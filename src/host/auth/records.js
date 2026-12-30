import { isPlainObject } from '../../shared/localize.js'
import { ACCOUNT_ERROR_CODES, accountCodeFromOAuthError } from '../../shared/errors.js'

export function validOAuthRecord(payload) {
  if (!isPlainObject(payload) || payload.version !== 1) return false
  if (typeof payload.environmentKey !== 'string') return false
  if (typeof payload.sessionId !== 'string' || !payload.sessionId) return false
  if (typeof payload.accessToken !== 'string' || typeof payload.refreshToken !== 'string') return false
  if (!Number.isFinite(payload.accessExpiresAt) || !Number.isFinite(payload.refreshExpiresAt)) return false
  const endpoints = payload.endpoints
  if (!isPlainObject(endpoints)) return false
  if (typeof endpoints.tokenUrl !== 'string' || typeof endpoints.sessionRevokeUrl !== 'string') return false
  if (typeof endpoints.clientId !== 'string') return false
  return true
}

export function normalizeAccount(user) {
  if (!isPlainObject(user)) return null
  if (typeof user.id !== 'string' || !user.id || typeof user.displayName !== 'string') return null
  const account = { id: user.id, displayName: user.displayName }
  if (typeof user.avatarUrl === 'string' && user.avatarUrl) account.avatarUrl = user.avatarUrl
  return account
}

export function mapAuthFailure(failure) {
  if (failure?.oauthError) return accountCodeFromOAuthError(failure.oauthError)
  if (failure?.status === 429 || failure?.status === 503) return ACCOUNT_ERROR_CODES.AUTH_TEMPORARILY_UNAVAILABLE
  return failure?.errorCode || ACCOUNT_ERROR_CODES.AUTH_FAILED
}
