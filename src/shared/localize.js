/** LocalizedText helpers shared by the Host validator and the Client summary. */

import { BCP47_PATTERN, MAX_TEXT_LENGTH } from './constants.js'

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function normalizedLocale(locale) {
  return String(locale || '').trim().replace(/_/g, '-').toLowerCase()
}

/** Languages whose scripts are written right-to-left. */
export function isRtlLocale(locale) {
  return ['ar', 'fa', 'he', 'ur'].includes(normalizedLocale(locale).split('-')[0])
}

/** Turn a string or a LocalizedText-like object into a fresh, safe LocalizedText shape. */
export function normalizeLocalizedText(value, fallback = '') {
  if (typeof value === 'string') return { default: value }
  if (!isPlainObject(value)) return { default: fallback }
  const out = { default: typeof value.default === 'string' ? value.default : fallback }
  if (isPlainObject(value.translations)) {
    const translations = {}
    for (const [locale, text] of Object.entries(value.translations)) {
      if (typeof text === 'string') translations[locale] = text
    }
    if (Object.keys(translations).length > 0) out.translations = translations
  }
  return out
}

export function localizedTextDefault(value) {
  if (typeof value === 'string') return value
  if (!isPlainObject(value)) return ''
  return typeof value.default === 'string' ? value.default : ''
}

/** Validate one LocalizedText field. Returns an error code or null. */
export function validateLocalizedText(value, { required = false } = {}) {
  if (value === undefined || value === null) return required ? 'TEXT_REQUIRED' : null
  if (typeof value === 'string') {
    if (required && value.trim() === '') return 'TEXT_REQUIRED'
    if (value.length > MAX_TEXT_LENGTH) return 'TEXT_TOO_LONG'
    return null
  }
  if (!isPlainObject(value)) return 'TEXT_INVALID'
  if (typeof value.default !== 'string') return 'TEXT_REQUIRED'
  if (required && value.default.trim() === '') return 'TEXT_REQUIRED'
  if (value.default.length > MAX_TEXT_LENGTH) return 'TEXT_TOO_LONG'
  if (value.translations !== undefined) {
    if (!isPlainObject(value.translations)) return 'TEXT_INVALID'
    for (const [locale, text] of Object.entries(value.translations)) {
      if (!BCP47_PATTERN.test(locale) || locale.toLowerCase() === 'default') return 'TEXT_LOCALE_INVALID'
      if (typeof text !== 'string' || text.trim() === '' || text.length > MAX_TEXT_LENGTH) return 'TEXT_INVALID'
    }
  }
  return null
}

/**
 * Resolve a LocalizedText for an active DSH locale.
 * Exact locale wins, then its base language, then the required default.
 */
export function resolveLocalizedText(value, locale) {
  if (typeof value === 'string') return value
  if (!isPlainObject(value)) return ''
  const defaultValue = typeof value.default === 'string' ? value.default : ''
  if (!isPlainObject(value.translations)) return defaultValue
  const translations = new Map(Object.entries(value.translations).map(([tag, text]) => [normalizedLocale(tag), text]))
  const active = normalizedLocale(locale)
  if (translations.has(active)) return translations.get(active)
  const base = active.split('-')[0]
  if (base && translations.has(base)) return translations.get(base)
  return defaultValue
}
