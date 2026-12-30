/** Stable account/sync error codes and OAuth error mapping shared by Host and Client. */

export const ACCOUNT_ERROR_CODES = {
  AUTH_CONFIG_MISSING: 'AUTH_CONFIG_MISSING',
  CALLBACK_ORIGIN_INVALID: 'CALLBACK_ORIGIN_INVALID',
  AUTH_TIMEOUT: 'AUTH_TIMEOUT',
  AUTH_CANCELLED: 'AUTH_CANCELLED',
  AUTH_DENIED: 'AUTH_DENIED',
  AUTH_FAILED: 'AUTH_FAILED',
  AUTH_INVALID_CLIENT: 'AUTH_INVALID_CLIENT',
  AUTH_TEMPORARILY_UNAVAILABLE: 'AUTH_TEMPORARILY_UNAVAILABLE',
  AUTH_STORAGE: 'AUTH_STORAGE',
  REAUTH_REQUIRED: 'REAUTH_REQUIRED',
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  ACCOUNT_LEFT: 'ACCOUNT_LEFT',
  INSUFFICIENT_SCOPE: 'INSUFFICIENT_SCOPE',
  INVALID_REQUEST: 'INVALID_REQUEST',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  RATE_LIMIT: 'RATE_LIMIT',
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  TOKEN_RESPONSE_INVALID: 'TOKEN_RESPONSE_INVALID',
  ENTITLEMENTS_INVALID: 'ENTITLEMENTS_INVALID',
  ENTITLEMENTS_INVALID_FIELD: 'ENTITLEMENTS_INVALID_FIELD',
  ENTITLEMENTS_TOO_LARGE: 'ENTITLEMENTS_TOO_LARGE',
  ENTITLEMENTS_CACHE_CONTROL: 'ENTITLEMENTS_CACHE_CONTROL',
  SESSION_CHANGED: 'SESSION_CHANGED',
}

/** Map an OAuth token-endpoint error name to a stable account code. */
export function accountCodeFromOAuthError(error) {
  switch (error) {
    case 'access_denied':
      return ACCOUNT_ERROR_CODES.AUTH_DENIED
    case 'invalid_client':
      return ACCOUNT_ERROR_CODES.AUTH_INVALID_CLIENT
    case 'temporarily_unavailable':
      return ACCOUNT_ERROR_CODES.AUTH_TEMPORARILY_UNAVAILABLE
    case 'invalid_grant':
    case 'invalid_scope':
    case 'unauthorized_client':
    case 'invalid_request':
    case 'unsupported_grant_type':
      return ACCOUNT_ERROR_CODES.AUTH_FAILED
    default:
      return ACCOUNT_ERROR_CODES.AUTH_FAILED
  }
}

export function isReauthOAuthError(error) {
  return error === 'invalid_grant' || error === 'invalid_client' || error === 'unauthorized_client'
    || error === 'access_denied'
}

export function isReauthAccountCode(code) {
  return code === ACCOUNT_ERROR_CODES.REAUTH_REQUIRED || code === ACCOUNT_ERROR_CODES.AUTH_FAILED
}

/** Whether a sync error should clear the local session and prompt re-authorization. */
export function accountInvalidCode(code) {
  return code === ACCOUNT_ERROR_CODES.ACCOUNT_DISABLED || code === ACCOUNT_ERROR_CODES.ACCOUNT_LEFT
}
