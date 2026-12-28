/** Validation of the server bootstrap response (contract v1). */

import {
  ACCOUNT_ENTRIES,
  BCP47_PATTERN,
  CONTRACT_MAJOR,
  DEFAULT_ACCOUNT_ENTRY,
  DEFAULT_SYNC_INTERVAL,
  MAX_SYNC_INTERVAL,
  MIN_SYNC_INTERVAL,
} from './constants.js'
import {
  isPlainObject,
  normalizeLocalizedText,
  validateLocalizedText,
} from './localize.js'
import {
  validateServerImageUrl,
  validateServiceUrl,
  validateTrustedEndpoint,
} from './url-policy.js'

function invalid(code, field) {
  return { ok: false, code, field }
}

function validateText(value, field, required = false) {
  const error = validateLocalizedText(value, { required })
  return error ? invalid('BOOTSTRAP_INVALID_FIELD', field) : { ok: true }
}

function validateImageSet(value, field, context) {
  if (value === undefined) return { ok: true, value: null }
  if (!isPlainObject(value)) return invalid('BOOTSTRAP_INVALID_FIELD', field)
  const out = {}
  for (const slot of ['light', 'dark']) {
    const raw = value[slot]
    if (raw === undefined) {
      if (slot === 'light') return invalid('BOOTSTRAP_INVALID_FIELD', `${field}.light`)
      continue
    }
    if (typeof raw !== 'string' || !raw.trim()) return invalid('BOOTSTRAP_INVALID_FIELD', `${field}.${slot}`)
    const result = validateServerImageUrl(raw, {
      serviceUrl: context.serviceUrl,
      trustedOrigins: context.trustedOrigins,
      required: true,
      field: `${field}.${slot}`,
    })
    if (!result.ok) return result
    out[slot] = result.value
  }
  return { ok: true, value: out }
}

function validateEndpoint(value, field, context, required = true) {
  if (value === undefined) {
    return required ? invalid('BOOTSTRAP_INVALID_FIELD', field) : { ok: true, value: null }
  }
  if (typeof value !== 'string') return invalid('BOOTSTRAP_INVALID_FIELD', field)
  const result = validateTrustedEndpoint(value, {
    serviceUrl: context.serviceUrl,
    trustedOrigins: context.trustedOrigins,
    required,
  })
  if (!result.ok) return invalid(result.code, field)
  return { ok: true, value: result.url.href }
}

/** Validate and normalize a bootstrap response. */
export function validateBootstrap(raw, { serviceUrl, trustedOrigins = [] } = {}) {
  const baseUrl = validateServiceUrl(serviceUrl)
  if (!baseUrl.ok) return invalid(baseUrl.code, 'serviceUrl')
  if (!isPlainObject(raw)) return invalid('BOOTSTRAP_INVALID', 'response')
  const context = { serviceUrl: baseUrl.url.href, trustedOrigins }

  if (typeof raw.contractVersion !== 'string' || !/^\d+\.\d+$/.test(raw.contractVersion)) {
    return invalid('BOOTSTRAP_INVALID_FIELD', 'contractVersion')
  }
  const major = Number(raw.contractVersion.split('.')[0])
  if (major !== CONTRACT_MAJOR) return invalid('CONTRACT_VERSION_UNSUPPORTED', 'contractVersion')
  if (!Number.isInteger(raw.revision) || raw.revision < 1) return invalid('BOOTSTRAP_INVALID_FIELD', 'revision')

  if (!isPlainObject(raw.locales)) return invalid('BOOTSTRAP_INVALID_FIELD', 'locales')
  const defaultLocale = raw.locales.default
  const supported = raw.locales.supported
  if (typeof defaultLocale !== 'string' || !BCP47_PATTERN.test(defaultLocale)) {
    return invalid('BOOTSTRAP_INVALID_FIELD', 'locales.default')
  }
  if (!Array.isArray(supported) || supported.length === 0 || supported.some((item) => typeof item !== 'string' || !BCP47_PATTERN.test(item))) {
    return invalid('BOOTSTRAP_INVALID_FIELD', 'locales.supported')
  }
  if (!supported.includes(defaultLocale)) return invalid('BOOTSTRAP_INVALID_FIELD', 'locales.supported')

  if (!isPlainObject(raw.branding)) return invalid('BOOTSTRAP_INVALID_FIELD', 'branding')
  const branding = raw.branding
  const nameCheck = validateText(branding.name, 'branding.name', true)
  if (!nameCheck.ok) return nameCheck
  const pageTitleCheck = validateText(branding.pageTitle, 'branding.pageTitle')
  if (!pageTitleCheck.ok) return pageTitleCheck
  const heroHeadlineCheck = validateText(branding.heroHeadline, 'branding.heroHeadline')
  if (!heroHeadlineCheck.ok) return heroHeadlineCheck
  if (branding.loginCopy !== undefined) {
    if (!isPlainObject(branding.loginCopy)) return invalid('BOOTSTRAP_INVALID_FIELD', 'branding.loginCopy')
    for (const key of ['heading', 'description', 'buttonLabel']) {
      const check = validateText(branding.loginCopy[key], `branding.loginCopy.${key}`)
      if (!check.ok) return check
    }
  }
  const logo = validateImageSet(branding.logo, 'branding.logo', context)
  if (!logo.ok) return logo
  const favicon = validateImageSet(branding.favicon, 'branding.favicon', context)
  if (!favicon.ok) return favicon

  let accountEntry = DEFAULT_ACCOUNT_ENTRY
  let showDshAccountSettings = true
  if (raw.ui !== undefined) {
    if (!isPlainObject(raw.ui)) return invalid('BOOTSTRAP_INVALID_FIELD', 'ui')
    if (raw.ui.accountEntry !== undefined) {
      if (!ACCOUNT_ENTRIES.includes(raw.ui.accountEntry)) return invalid('BOOTSTRAP_INVALID_FIELD', 'ui.accountEntry')
      accountEntry = raw.ui.accountEntry
    }
    if (raw.ui.showDshAccountSettings !== undefined) {
      if (typeof raw.ui.showDshAccountSettings !== 'boolean') return invalid('BOOTSTRAP_INVALID_FIELD', 'ui.showDshAccountSettings')
      showDshAccountSettings = raw.ui.showDshAccountSettings
    }
  }

  let intervalSeconds = DEFAULT_SYNC_INTERVAL
  if (raw.sync !== undefined) {
    if (!isPlainObject(raw.sync)) return invalid('BOOTSTRAP_INVALID_FIELD', 'sync')
    if (raw.sync.intervalSeconds !== undefined) {
      const interval = raw.sync.intervalSeconds
      if (!Number.isInteger(interval) || interval < MIN_SYNC_INTERVAL || interval > MAX_SYNC_INTERVAL) {
        return invalid('BOOTSTRAP_INVALID_FIELD', 'sync.intervalSeconds')
      }
      intervalSeconds = interval
    }
  }

  if (!isPlainObject(raw.auth)) return invalid('BOOTSTRAP_INVALID_FIELD', 'auth')
  if (typeof raw.auth.clientId !== 'string' || !raw.auth.clientId.trim()) {
    return invalid('BOOTSTRAP_INVALID_FIELD', 'auth.clientId')
  }
  if (!Array.isArray(raw.auth.scopes) || raw.auth.scopes.some((item) => typeof item !== 'string')) {
    return invalid('BOOTSTRAP_INVALID_FIELD', 'auth.scopes')
  }
  const authorizationUrl = validateEndpoint(raw.auth.authorizationUrl, 'auth.authorizationUrl', context)
  if (!authorizationUrl.ok) return authorizationUrl
  const tokenUrl = validateEndpoint(raw.auth.tokenUrl, 'auth.tokenUrl', context)
  if (!tokenUrl.ok) return tokenUrl
  const revocationUrl = validateEndpoint(raw.auth.revocationUrl, 'auth.revocationUrl', context)
  if (!revocationUrl.ok) return revocationUrl
  const sessionRevokeUrl = validateEndpoint(raw.auth.sessionRevokeUrl, 'auth.sessionRevokeUrl', context)
  if (!sessionRevokeUrl.ok) return sessionRevokeUrl
  if (!isPlainObject(raw.api)) return invalid('BOOTSTRAP_INVALID_FIELD', 'api')
  const entitlementsUrl = validateEndpoint(raw.api.entitlementsUrl, 'api.entitlementsUrl', context)
  if (!entitlementsUrl.ok) return entitlementsUrl

  const normalizedBranding = { name: normalizeLocalizedText(branding.name) }
  if (branding.pageTitle !== undefined) normalizedBranding.pageTitle = normalizeLocalizedText(branding.pageTitle)
  if (branding.heroHeadline !== undefined) normalizedBranding.heroHeadline = normalizeLocalizedText(branding.heroHeadline)
  if (logo.value) normalizedBranding.logo = logo.value
  if (favicon.value) normalizedBranding.favicon = favicon.value
  if (branding.loginCopy !== undefined) {
    const copy = {}
    for (const key of ['heading', 'description', 'buttonLabel']) {
      if (branding.loginCopy[key] !== undefined) copy[key] = normalizeLocalizedText(branding.loginCopy[key])
    }
    if (Object.keys(copy).length > 0) normalizedBranding.loginCopy = copy
  }

  return {
    ok: true,
    config: {
      contractVersion: raw.contractVersion,
      revision: raw.revision,
      locales: { default: defaultLocale, supported: [...supported] },
      branding: normalizedBranding,
      ui: { accountEntry, showDshAccountSettings },
      sync: { intervalSeconds },
      auth: {
        clientId: raw.auth.clientId.trim(),
        scopes: [...raw.auth.scopes],
        authorizationUrl: authorizationUrl.value,
        tokenUrl: tokenUrl.value,
        revocationUrl: revocationUrl.value,
        sessionRevokeUrl: sessionRevokeUrl.value,
      },
      api: { entitlementsUrl: entitlementsUrl.value },
    },
  }
}
