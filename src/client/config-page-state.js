/**
 * Keep unsaved configuration-page inputs and the verified preview for the
 * current browser tab. Applied configuration always lives in the Host profile;
 * this only prevents navigation inside DSH from discarding work in progress.
 */

import { normalizeManualConfig } from '../shared/config-model.js'

const STORAGE_KEY = 'dsh-customizer:config-page:v2'
const STORAGE_VERSION = 2

function defaultStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

function readPreview(value) {
  if (!value || typeof value !== 'object') return null
  if (!value.config || typeof value.config !== 'object') return null
  if (value.fetchedAt !== undefined && typeof value.fetchedAt !== 'string') return null
  return {
    config: value.config,
    fetchedAt: typeof value.fetchedAt === 'string' ? value.fetchedAt : '',
  }
}

/** Read a previously saved draft, returning null when it is absent or invalid. */
export function readConfigPageState(storage = defaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') return null
  let parsed
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return null
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) return null
  const mode = parsed.mode === 'manual' ? 'manual' : parsed.mode === 'server' ? 'server' : ''
  if (!mode) return null
  const server = {
    serviceUrl: typeof parsed.server?.serviceUrl === 'string' ? parsed.server.serviceUrl : '',
    trustedOrigins: typeof parsed.server?.trustedOrigins === 'string' ? parsed.server.trustedOrigins : '',
  }
  return {
    mode,
    server,
    manual: normalizeManualConfig(parsed.manual),
    preview: readPreview(parsed.preview),
  }
}

/** Persist the draft for this tab; storage failures must never break the form. */
export function writeConfigPageState(state, storage = defaultStorage()) {
  if (!storage || typeof storage.setItem !== 'function') return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({
      version: STORAGE_VERSION,
      mode: state?.mode === 'manual' ? 'manual' : 'server',
      server: {
        serviceUrl: typeof state?.server?.serviceUrl === 'string' ? state.server.serviceUrl : '',
        trustedOrigins: typeof state?.server?.trustedOrigins === 'string' ? state.server.trustedOrigins : '',
      },
      manual: normalizeManualConfig(state?.manual),
      preview: readPreview(state?.preview),
    }))
    return true
  } catch {
    return false
  }
}

export function clearConfigPageState(storage = defaultStorage()) {
  if (!storage || typeof storage.removeItem !== 'function') return
  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore unavailable storage.
  }
}

export { STORAGE_KEY as CONFIG_PAGE_STORAGE_KEY }
