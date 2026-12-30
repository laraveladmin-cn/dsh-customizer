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

function buildFavicon(favicon) {
  return buildLogo(favicon)
}

/** Resolve the optional login copy for the active locale; missing fields fall back to the plugin's built-in copy. */
function buildLoginCopy(loginCopy, locale) {
  const copy = {}
  for (const key of ['heading', 'description', 'buttonLabel']) {
    const text = resolveLocalizedText(loginCopy?.[key], locale).trim()
    if (text) copy[key] = text
  }
  return copy
}

/** Whether a normalized UI configuration selects the custom system account surfaces. */
export function isCustomAccountEntry(ui) {
  return ui?.accountEntry === 'custom'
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
  const pageTitle = configured
    ? (resolveLocalizedText(branding?.pageTitle, locale).trim() || name)
    : ''
  const heroHeadline = configured ? resolveLocalizedText(branding?.heroHeadline, locale).trim() : ''
  const ui = config?.ui || {}
  return {
    ready: Boolean(options.ready),
    error: options.error || null,
    configured,
    source: configured ? (effective?.source || 'manual') : '',
    locale: locale || '',
    name,
    pageTitle,
    initial: firstGrapheme(name),
    heroHeadline,
    loginCopy: configured ? buildLoginCopy(branding?.loginCopy, locale) : {},
    logo: configured ? buildLogo(branding?.logo) : { light: '', dark: '' },
    favicon: configured ? buildFavicon(branding?.favicon) : { light: '', dark: '' },
    ui: {
      accountEntry: ACCOUNT_ENTRIES.includes(ui.accountEntry) ? ui.accountEntry : DEFAULT_ACCOUNT_ENTRY,
    },
  }
}

export function emptyBrandingSnapshot(locale = '', options = {}) {
  return buildBrandingSnapshot(null, locale, options)
}
