/** Canonical plugin/manual configuration model shared by Host and Client. */

import {
  ACCOUNT_ENTRIES,
  ASSET_REF_PATTERN,
  ASSET_REF_PREFIX,
  DEFAULT_ACCOUNT_ENTRY,
  DEFAULT_SYNC_INTERVAL,
  MANUAL_IMAGE_FIELDS,
  MAX_SYNC_INTERVAL,
  MAX_TEXT_LENGTH,
  MIN_SYNC_INTERVAL,
  LOGIN_REQUIRED_FIELDS,
} from './constants.js'
import {
  isPlainObject,
  localizedTextDefault,
  normalizeLocalizedText,
  validateLocalizedText,
} from './localize.js'
import { normalizeTrustedOrigins, validateManualUrl } from './url-policy.js'

export function createDefaultManualConfig() {
  return {
    branding: {
      name: { default: '' },
      pageTitle: { default: '' },
      heroHeadline: { default: '' },
      logo: {},
      favicon: {},
      loginCopy: { description: { default: '' } },
    },
    ui: { accountEntry: DEFAULT_ACCOUNT_ENTRY },
    sync: { intervalSeconds: DEFAULT_SYNC_INTERVAL },
    auth: {
      clientId: '',
      scopes: [],
      authorizationUrl: '',
      tokenUrl: '',
      revocationUrl: '',
      sessionRevokeUrl: '',
    },
    api: { entitlementsUrl: '' },
  }
}

function normalizeImageSet(value) {
  const out = {}
  if (!isPlainObject(value)) return out
  for (const slot of ['light', 'dark']) {
    const text = typeof value[slot] === 'string' ? value[slot].trim() : ''
    if (text) out[slot] = text
  }
  return out
}

function normalizeScopes(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean)
  if (typeof value === 'string') return value.split(/[\s,]+/).map((item) => item.trim()).filter(Boolean)
  return []
}

function normalizeInterval(value) {
  if (value === '' || value === null || value === undefined) return DEFAULT_SYNC_INTERVAL
  const number = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value
  return Number.isInteger(number) && number >= MIN_SYNC_INTERVAL && number <= MAX_SYNC_INTERVAL
    ? number
    : DEFAULT_SYNC_INTERVAL
}

export function normalizeManualConfig(raw) {
  const base = createDefaultManualConfig()
  if (!isPlainObject(raw)) return base
  const branding = isPlainObject(raw.branding) ? raw.branding : {}
  const loginCopyRaw = isPlainObject(branding.loginCopy) ? branding.loginCopy : {}
  const loginCopy = { description: normalizeLocalizedText(loginCopyRaw.description) }
  for (const key of ['heading', 'buttonLabel']) {
    if (loginCopyRaw[key] !== undefined) loginCopy[key] = normalizeLocalizedText(loginCopyRaw[key])
  }
  const ui = isPlainObject(raw.ui) ? raw.ui : {}
  const sync = isPlainObject(raw.sync) ? raw.sync : {}
  const auth = isPlainObject(raw.auth) ? raw.auth : {}
  const api = isPlainObject(raw.api) ? raw.api : {}
  const normalized = {
    branding: {
      name: normalizeLocalizedText(branding.name),
      pageTitle: normalizeLocalizedText(branding.pageTitle),
      heroHeadline: normalizeLocalizedText(branding.heroHeadline),
      logo: normalizeImageSet(branding.logo),
      favicon: normalizeImageSet(branding.favicon),
      loginCopy,
    },
    ui: {
      accountEntry: ACCOUNT_ENTRIES.includes(ui.accountEntry) ? ui.accountEntry : DEFAULT_ACCOUNT_ENTRY,
    },
    sync: { intervalSeconds: normalizeInterval(sync.intervalSeconds) },
    auth: {
      clientId: typeof auth.clientId === 'string' ? auth.clientId.trim() : '',
      scopes: normalizeScopes(auth.scopes),
      authorizationUrl: typeof auth.authorizationUrl === 'string' ? auth.authorizationUrl.trim() : '',
      tokenUrl: typeof auth.tokenUrl === 'string' ? auth.tokenUrl.trim() : '',
      revocationUrl: typeof auth.revocationUrl === 'string' ? auth.revocationUrl.trim() : '',
      sessionRevokeUrl: typeof auth.sessionRevokeUrl === 'string' ? auth.sessionRevokeUrl.trim() : '',
    },
    api: {
      entitlementsUrl: typeof api.entitlementsUrl === 'string' ? api.entitlementsUrl.trim() : '',
    },
  }
  if (normalized.ui.accountEntry === 'custom' && !loginState(normalized).complete) {
    normalized.ui.accountEntry = DEFAULT_ACCOUNT_ENTRY
  }
  return normalized
}

export function normalizePluginConfig(raw) {
  const value = isPlainObject(raw) ? raw : {}
  const trusted = normalizeTrustedOrigins(value.trustedOrigins)
  return {
    serviceUrl: typeof value.serviceUrl === 'string' ? value.serviceUrl.trim() : '',
    trustedOrigins: trusted.ok ? trusted.origins : [],
    manual: normalizeManualConfig(value.manual),
  }
}

/** True when a saved manual config still equals the untouched defaults. */
export function isManualConfigEmpty(raw) {
  const manual = normalizeManualConfig(raw)
  const empty = createDefaultManualConfig()
  return JSON.stringify(manual) === JSON.stringify(empty)
}

function imageValue(manual, field) {
  const [, group, slot] = field.split('.')
  return typeof manual?.branding?.[group]?.[slot] === 'string' ? manual.branding[group][slot].trim() : ''
}

export function collectAssetRefs(manual) {
  const ids = new Set()
  for (const field of MANUAL_IMAGE_FIELDS) {
    const value = imageValue(manual, field)
    const match = ASSET_REF_PATTERN.exec(value)
    if (match) ids.add(match[1])
  }
  return ids
}

function normalizeLoginFields(manual) {
  return {
    clientId: String(manual?.auth?.clientId ?? '').trim(),
    authorizationUrl: String(manual?.auth?.authorizationUrl ?? '').trim(),
    tokenUrl: String(manual?.auth?.tokenUrl ?? '').trim(),
    revocationUrl: String(manual?.auth?.revocationUrl ?? '').trim(),
    sessionRevokeUrl: String(manual?.auth?.sessionRevokeUrl ?? '').trim(),
    entitlementsUrl: String(manual?.api?.entitlementsUrl ?? '').trim(),
  }
}

export function loginState(manual) {
  const values = normalizeLoginFields(manual)
  const missingKeys = LOGIN_REQUIRED_FIELDS.filter((key) => values[key] === '')
  return { complete: missingKeys.length === 0, missingKeys }
}

/** Validate the manual form input. Field errors use stable error keys/codes. */
export function validateManualInput(raw) {
  const input = isPlainObject(raw) ? raw : {}
  const branding = isPlainObject(input.branding) ? input.branding : {}
  const errors = {}
  const name = typeof branding.name === 'string' ? branding.name : localizedTextDefault(branding.name)
  if (!name.trim()) errors['branding.name'] = 'BRAND_REQUIRED'
  else if (name.length > MAX_TEXT_LENGTH) errors['branding.name'] = 'TEXT_TOO_LONG'
  if (localizedTextDefault(branding.pageTitle).length > MAX_TEXT_LENGTH) {
    errors['branding.pageTitle'] = 'TEXT_TOO_LONG'
  }
  if (localizedTextDefault(branding.heroHeadline).length > MAX_TEXT_LENGTH) {
    errors['branding.heroHeadline'] = 'TEXT_TOO_LONG'
  }
  const copy = isPlainObject(branding.loginCopy) ? branding.loginCopy : {}
  for (const key of ['heading', 'description', 'buttonLabel']) {
    if (localizedTextDefault(copy[key]).length > MAX_TEXT_LENGTH) {
      errors[`branding.loginCopy.${key}`] = 'TEXT_TOO_LONG'
    }
  }
  for (const field of MANUAL_IMAGE_FIELDS) {
    const value = imageValue(input, field)
    if (!value) continue
    if (value.startsWith(ASSET_REF_PREFIX)) {
      if (!ASSET_REF_PATTERN.test(value)) errors[field] = 'ASSET_REF_INVALID'
    } else {
      const result = validateManualUrl(value)
      if (!result.ok) errors[field] = result.code
    }
  }
  const ui = isPlainObject(input.ui) ? input.ui : {}
  if (ui.accountEntry !== undefined && !ACCOUNT_ENTRIES.includes(ui.accountEntry)) {
    errors['ui.accountEntry'] = 'ACCOUNT_ENTRY_INVALID'
  }
  const intervalRaw = input.sync?.intervalSeconds
  if (intervalRaw !== undefined && intervalRaw !== '' && intervalRaw !== null) {
    const interval = typeof intervalRaw === 'string' && /^\d+$/.test(intervalRaw.trim())
      ? Number(intervalRaw.trim())
      : intervalRaw
    if (!Number.isInteger(interval) || interval < MIN_SYNC_INTERVAL || interval > MAX_SYNC_INTERVAL) {
      errors['sync.intervalSeconds'] = 'SYNC_INTERVAL_INVALID'
    }
  }
  const auth = isPlainObject(input.auth) ? input.auth : {}
  if (auth.clientId !== undefined && typeof auth.clientId !== 'string') errors['auth.clientId'] = 'TEXT_INVALID'
  if (auth.scopes !== undefined && !Array.isArray(auth.scopes) && typeof auth.scopes !== 'string') {
    errors['auth.scopes'] = 'SCOPES_INVALID'
  }
  for (const key of ['authorizationUrl', 'tokenUrl', 'revocationUrl', 'sessionRevokeUrl']) {
    const value = typeof auth[key] === 'string' ? auth[key].trim() : ''
    if (!value) continue
    const result = validateManualUrl(value)
    if (!result.ok) errors[`auth.${key}`] = result.code
  }
  const entitlements = typeof input.api?.entitlementsUrl === 'string' ? input.api.entitlementsUrl.trim() : ''
  if (entitlements) {
    const result = validateManualUrl(entitlements)
    if (!result.ok) errors['api.entitlementsUrl'] = result.code
  }
  const manual = normalizeManualConfig(input)
  const login = loginState(manual)
  if (input.ui?.accountEntry === 'custom' && !login.complete) {
    errors['ui.accountEntry'] = 'ACCOUNT_ENTRY_LOGIN_REQUIRED'
  }
  return { ok: Object.keys(errors).length === 0, errors, manual, login }
}

function nonEmptyLocalized(value) {
  return localizedTextDefault(value).trim() !== '' || Object.keys(value?.translations || {}).length > 0
}

/** Build the contract-shaped effective config for manual mode. */
export function buildManualEffectiveConfig(manual) {
  const normalized = normalizeManualConfig(manual)
  const name = normalized.branding.name
  if (!name.default.trim()) return null
  const branding = { name }
  if (nonEmptyLocalized(normalized.branding.pageTitle)) branding.pageTitle = normalized.branding.pageTitle
  if (nonEmptyLocalized(normalized.branding.heroHeadline)) branding.heroHeadline = normalized.branding.heroHeadline
  if (Object.keys(normalized.branding.logo).length > 0) branding.logo = normalized.branding.logo
  if (Object.keys(normalized.branding.favicon).length > 0) branding.favicon = normalized.branding.favicon
  const copy = {}
  for (const [key, value] of Object.entries(normalized.branding.loginCopy)) {
    if (nonEmptyLocalized(value)) copy[key] = value
  }
  if (Object.keys(copy).length > 0) branding.loginCopy = copy
  const config = {
    branding,
    ui: normalized.ui,
    sync: normalized.sync,
  }
  const login = loginState(normalized)
  if (login.complete) {
    config.auth = {
      clientId: normalized.auth.clientId,
      scopes: normalized.auth.scopes,
      authorizationUrl: normalized.auth.authorizationUrl,
      tokenUrl: normalized.auth.tokenUrl,
      revocationUrl: normalized.auth.revocationUrl,
      sessionRevokeUrl: normalized.auth.sessionRevokeUrl,
    }
    config.api = { entitlementsUrl: normalized.api.entitlementsUrl }
  }
  return config
}

export function isValidManualLocalized(value, { required = false } = {}) {
  return validateLocalizedText(value, { required }) === null
}
