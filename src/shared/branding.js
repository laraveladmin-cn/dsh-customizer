/** Derive the applied DSH branding surface from the effective plugin configuration. */

import {
  ACCOUNT_ENTRIES,
  ASSET_REF_PATTERN,
  DEFAULT_ACCOUNT_ENTRY,
} from './constants.js'
import { resolveLocalizedText } from './localize.js'
import { validateManualUrl } from './url-policy.js'

/**
 * Keep only image values the configuration contract allows: a managed asset
 * reference or a validated remote image URL. Everything else is ignored.
 */
export function usableImageRef(value) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (ASSET_REF_PATTERN.test(trimmed)) return trimmed
  const result = validateManualUrl(trimmed)
  return result.ok && result.url ? trimmed : ''
}

function firstGrapheme(text) {
  const trimmed = String(text || '').trim()
  if (!trimmed) return ''
  const first = Array.from(trimmed)[0] || ''
  return first.toLocaleUpperCase()
}

function buildLogo(logo) {
  return {
    light: usableImageRef(logo?.light),
    dark: usableImageRef(logo?.dark),
  }
}

/**
 * Build a small, immutable snapshot consumed by the main-UI brand slots.
 * When the configuration is absent or not active, every brand value is empty
 * so the caller leaves DSH's built-in occupants untouched.
 */
export function buildBrandingSnapshot(data, locale, options = {}) {
  const effective = data?.effective
  const configured = Boolean(effective?.configured && effective?.config)
  const config = configured ? effective.config : null
  const branding = config?.branding
  const name = configured ? resolveLocalizedText(branding?.name, locale).trim() : ''
  const heroHeadline = configured ? resolveLocalizedText(branding?.heroHeadline, locale).trim() : ''
  const ui = config?.ui || {}
  return {
    ready: Boolean(options.ready),
    error: options.error || null,
    configured,
    source: configured ? (effective?.source || 'manual') : '',
    locale: locale || '',
    name,
    initial: firstGrapheme(name),
    heroHeadline,
    logo: configured ? buildLogo(branding?.logo) : { light: '', dark: '' },
    ui: {
      accountEntry: ACCOUNT_ENTRIES.includes(ui.accountEntry) ? ui.accountEntry : DEFAULT_ACCOUNT_ENTRY,
      showDshAccountSettings: ui.showDshAccountSettings !== false,
    },
  }
}

export function emptyBrandingSnapshot(locale = '', options = {}) {
  return buildBrandingSnapshot(null, locale, options)
}
