/** URL, origin and trusted-origin policy shared by Host and Client. */

const LOOPBACK_HOSTS = new Set(['localhost', '::1', '[::1]'])

export function isLoopbackHost(hostname) {
  const host = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase()
  if (LOOPBACK_HOSTS.has(host)) return true
  return /^127(?:\.\d{1,3}){3}$/.test(host) && host.split('.').every((part) => Number(part) <= 255)
}

function allowedProtocol(url, allowLoopbackHttp) {
  if (url.protocol === 'https:') return true
  return allowLoopbackHttp && url.protocol === 'http:' && isLoopbackHost(url.hostname)
}

/**
 * Validate an absolute URL.
 * @returns {{ok: true, url: URL} | {ok: false, code: string}}
 */
export function validateUrl(raw, {
  required = false,
  codePrefix = 'URL',
  allowLoopbackHttp = true,
  forbidQuery = false,
  forbidFragment = false,
  originOnly = false,
} = {}) {
  const value = String(raw ?? '').trim()
  if (!value) {
    if (required) return { ok: false, code: `${codePrefix}_REQUIRED` }
    return { ok: true, url: null }
  }
  let url
  try {
    url = new URL(value)
  } catch {
    return { ok: false, code: `${codePrefix}_INVALID` }
  }
  if (!['https:', 'http:'].includes(url.protocol)) return { ok: false, code: `${codePrefix}_INVALID` }
  if (!allowedProtocol(url, allowLoopbackHttp)) return { ok: false, code: `${codePrefix}_HTTPS_REQUIRED` }
  if (url.username || url.password) return { ok: false, code: `${codePrefix}_CREDENTIALS` }
  if (forbidQuery && url.search) return { ok: false, code: `${codePrefix}_QUERY` }
  if (forbidFragment && url.hash) return { ok: false, code: `${codePrefix}_FRAGMENT` }
  if (originOnly && (url.pathname !== '/' || url.search || url.hash)) {
    return { ok: false, code: `${codePrefix}_ORIGIN_ONLY` }
  }
  return { ok: true, url }
}

export function validateServiceUrl(raw) {
  return validateUrl(raw, {
    required: true,
    codePrefix: 'SERVICE_URL',
    forbidQuery: true,
    forbidFragment: true,
  })
}

export function validateManualUrl(raw) {
  return validateUrl(raw, { codePrefix: 'URL' })
}

/** Parse a newline/comma separated origin list or an array into normalized origins. */
export function normalizeTrustedOrigins(input) {
  const rawList = Array.isArray(input)
    ? input
    : String(input ?? '').split(/[\n,]+/)
  const origins = []
  for (const item of rawList) {
    const value = String(item ?? '').trim()
    if (!value) continue
    const result = validateUrl(value, {
      required: true,
      codePrefix: 'TRUSTED_ORIGIN',
      originOnly: true,
      forbidQuery: true,
      forbidFragment: true,
    })
    if (!result.ok) return { ok: false, code: 'TRUSTED_ORIGIN_INVALID' }
    if (!origins.includes(result.url.origin)) origins.push(result.url.origin)
  }
  return { ok: true, origins }
}

export function isTrustedOrigin(url, serviceUrl, trustedOrigins = []) {
  if (!url) return false
  const origins = new Set()
  if (serviceUrl) {
    try { origins.add(new URL(serviceUrl).origin) } catch { /* ignored */ }
  }
  for (const origin of trustedOrigins) origins.add(origin)
  return origins.has(url.origin)
}

/**
 * Validate an endpoint that must be same-origin or trusted. With
 * `allowRootRelative`, a `/...` reference resolves against the service origin
 * (protocol-relative `//host/...` stays rejected).
 */
export function validateTrustedEndpoint(raw, {
  serviceUrl,
  trustedOrigins = [],
  required = true,
  allowRootRelative = false,
} = {}) {
  const value = String(raw ?? '').trim()
  let base
  if (allowRootRelative && value.startsWith('/') && !value.startsWith('//')) {
    if (!serviceUrl) return { ok: false, code: 'UNTRUSTED_ORIGIN' }
    try {
      base = { ok: true, url: new URL(value, serviceUrl) }
    } catch {
      return { ok: false, code: 'URL_INVALID' }
    }
  } else {
    base = validateUrl(raw, { required, codePrefix: 'URL' })
  }
  if (!base.ok) return base
  if (!base.url) return { ok: true, url: null }
  if (!isTrustedOrigin(base.url, serviceUrl, trustedOrigins)) return { ok: false, code: 'UNTRUSTED_ORIGIN' }
  return base
}

/**
 * Validate a server-mode image URL. Root-relative URLs resolve against serviceUrl;
 * absolute URLs must be HTTPS/loopback HTTP and same-origin or trusted.
 * @returns {{ok: true, value: string, url: URL} | {ok: false, code: string}}
 */
export function validateServerImageUrl(raw, {
  serviceUrl,
  trustedOrigins = [],
  required = false,
  field = 'image',
} = {}) {
  const value = String(raw ?? '').trim()
  if (!value) {
    return required
      ? { ok: false, code: 'BOOTSTRAP_INVALID_FIELD', field }
      : { ok: true, value: '' }
  }
  let url
  if (value.startsWith('/') && !value.startsWith('//')) {
    if (!serviceUrl) return { ok: false, code: 'UNTRUSTED_ORIGIN', field }
    try {
      url = new URL(value, serviceUrl)
    } catch {
      return { ok: false, code: 'BOOTSTRAP_INVALID_FIELD', field }
    }
  } else {
    const parsed = validateUrl(value, { codePrefix: 'IMAGE_URL' })
    if (!parsed.ok) return { ok: false, code: parsed.code, field }
    url = parsed.url
  }
  if (!['https:', 'http:'].includes(url.protocol) || !allowedProtocol(url, true)) {
    return { ok: false, code: 'IMAGE_URL_HTTPS_REQUIRED', field }
  }
  if (url.username || url.password) return { ok: false, code: 'IMAGE_URL_CREDENTIALS', field }
  if (!isTrustedOrigin(url, serviceUrl, trustedOrigins)) return { ok: false, code: 'UNTRUSTED_ORIGIN', field }
  return { ok: true, value: url.href, url }
}
