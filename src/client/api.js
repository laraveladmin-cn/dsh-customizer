import {
  API_BASE,
  ASSET_PATH,
  ASSET_REF_PATTERN,
  ACCOUNT_CHANGED_EVENT,
  CONFIG_CHANGED_EVENT,
} from '../shared/constants.js'

export class ApiError extends Error {
  constructor(code, status = 0, payload = {}) {
    super(code)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.field = payload.field
    this.params = payload.params
    this.fieldErrors = payload.fieldErrors
  }
}

async function errorFromResponse(response) {
  let payload
  try {
    payload = await response.json()
  } catch {
    payload = undefined
  }
  const error = payload?.error || {}
  return new ApiError(error.code || `HTTP_${response.status}`, response.status, error)
}

async function request(path, { method = 'GET', body, signal, headers = {} } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError('API_UNAVAILABLE')
  }
  if (!response.ok) throw await errorFromResponse(response)
  try {
    return await response.json()
  } catch {
    throw new ApiError('API_UNAVAILABLE', response.status)
  }
}

export function getState(signal) {
  return request('/api/state', { signal })
}

export function previewBootstrap({ serviceUrl, trustedOrigins }, signal) {
  return request('/api/bootstrap', {
    method: 'POST',
    body: { serviceUrl, trustedOrigins },
    signal,
  })
}

export function applyServer({ serviceUrl, trustedOrigins }, signal) {
  return request('/api/config', {
    method: 'POST',
    body: { action: 'apply-server', serviceUrl, trustedOrigins },
    signal,
  })
}

export function applyManual(manual, signal) {
  return request('/api/config', {
    method: 'POST',
    body: { action: 'apply-manual', manual },
    signal,
  })
}

export function removeConfig(signal) {
  return request('/api/config', { method: 'POST', body: { action: 'remove' }, signal })
}

export function getDocs(signal) {
  return request('/api/docs', { signal })
}

export async function uploadAsset({ file, kind }, signal) {
  let bytes
  try {
    bytes = await file.arrayBuffer()
  } catch {
    throw new ApiError('IMAGE_READ_FAILED')
  }
  const query = new URLSearchParams({ kind, name: file.name || `${kind}-image` })
  let response
  try {
    response = await fetch(`${API_BASE}/api/assets?${query.toString()}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        accept: 'application/json',
        'content-type': file.type || 'application/octet-stream',
      },
      body: bytes,
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError('API_UNAVAILABLE')
  }
  if (!response.ok) throw await errorFromResponse(response)
  return response.json()
}

export function assetIdFromRef(ref) {
  const match = ASSET_REF_PATTERN.exec(String(ref || ''))
  return match ? match[1] : ''
}

export function isAssetRef(ref) {
  return Boolean(assetIdFromRef(ref))
}

export function assetUrl(ref) {
  const id = assetIdFromRef(ref)
  return id ? `${ASSET_PATH}/${id}` : ''
}

/** Tell the application-level branding slots that a save or removal completed. */
export function notifyConfigChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(CONFIG_CHANGED_EVENT))
}

/** Tell the account visibility store that the plugin account state may have changed. */
export function notifyAccountChanged() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ACCOUNT_CHANGED_EVENT))
}

export function getAccountState(signal) {
  return request('/api/account/state', { signal })
}

export function startAccount(locale = '', signal) {
  return request('/api/account/start', {
    method: 'POST',
    signal,
    headers: typeof locale === 'string' && locale ? { 'accept-language': locale } : {},
  })
}

export function cancelAccount() {
  return request('/api/account/cancel', { method: 'POST' })
}

export function logoutAccount() {
  return request('/api/account/logout', { method: 'POST' })
}

export function syncAccount() {
  return request('/api/account/sync', { method: 'POST' })
}

export function getDesktopIcon(signal) {
  return request('/api/desktop-icon', { signal })
}

export function desktopIconAction(action, signal) {
  return request('/api/desktop-icon', { method: 'POST', body: { action }, signal })
}
