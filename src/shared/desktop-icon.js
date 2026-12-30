/**
 * Pure rules for the macOS DSH Desktop app-icon compatibility mode.
 *
 * The compatibility helper rewrites the installed app's icon resources and
 * re-signs the bundle ad-hoc, so every state transition is derived from a
 * small normalized state object shared by Host routes, the detached helper
 * and tests. No Node or DOM APIs belong in this module.
 */

export const DESKTOP_ICON_APP_ID = 'com.deepseek.dsh'
export const DESKTOP_ICON_STATE_VERSION = 1
export const DESKTOP_ICON_MODES = ['default', 'pendingApply', 'pendingRestore', 'applied', 'failed']
export const DESKTOP_ICON_ACTIONS = ['apply', 'restore', 'cancel']
export const DESKTOP_ICON_PENDING_ACTIONS = ['apply', 'restore']
export const DESKTOP_ICON_DIR_NAME = 'desktop-icon'

/**
 * Resolve the enclosing macOS application bundle from the running executable.
 * Returns an empty string outside a `.app` bundle or on other platforms.
 */
export function appBundleFromExecPath(execPath, platform = 'darwin') {
  if (platform !== 'darwin') return ''
  const value = String(execPath || '').trim()
  if (!value.startsWith('/')) return ''
  const marker = '.app/'
  const index = value.indexOf(marker)
  if (index >= 0) return value.slice(0, index + '.app'.length)
  return value.endsWith('.app') ? value : ''
}

function isoOrNull(value) {
  return typeof value === 'string' && value.trim() ? value : null
}

function stringOrNull(value) {
  return typeof value === 'string' && value.trim() ? value : null
}

/**
 * Normalize a persisted state document. Unknown or malformed fields fall back
 * to the safe "original icon installed" state instead of guessing.
 */
export function normalizeDesktopIconState(raw) {
  const installed = raw?.installed === 'branded' ? 'branded' : 'default'
  const rawPending = raw?.pending && typeof raw.pending === 'object' ? raw.pending : null
  const action = DESKTOP_ICON_PENDING_ACTIONS.includes(rawPending?.action) ? rawPending.action : null
  const helperPid = Number.isInteger(rawPending?.helperPid) && rawPending.helperPid > 1
    ? rawPending.helperPid
    : null
  const pending = action
    ? {
      action,
      source: action === 'apply' ? stringOrNull(rawPending.source) : null,
      startedAt: isoOrNull(rawPending.startedAt),
      helperPid,
    }
    : null
  const lastError = typeof raw?.lastError === 'string' && /^[A-Z][A-Z0-9_]+$/.test(raw.lastError)
    ? raw.lastError
    : null
  return {
    version: DESKTOP_ICON_STATE_VERSION,
    installed,
    appliedAt: installed === 'branded' ? isoOrNull(raw?.appliedAt) : null,
    appliedSource: installed === 'branded' ? stringOrNull(raw?.appliedSource) : null,
    pending,
    lastError,
    lastErrorAt: lastError ? isoOrNull(raw?.lastErrorAt) : null,
  }
}

export function defaultDesktopIconState() {
  return normalizeDesktopIconState(null)
}

/** Map the persisted state to the public UI mode. */
export function desktopIconMode(state) {
  const normalized = normalizeDesktopIconState(state)
  if (normalized.pending) {
    return normalized.pending.action === 'apply' ? 'pendingApply' : 'pendingRestore'
  }
  if (normalized.installed === 'branded') return 'applied'
  if (normalized.lastError) return 'failed'
  return 'default'
}

/** Pending jobs block new work until they finish, fail or are cancelled. */
export function canStartDesktopIconAction(state, action) {
  const normalized = normalizeDesktopIconState(state)
  if (normalized.pending) return false
  if (action === 'apply') return true
  if (action === 'restore') return normalized.installed === 'branded'
  return false
}

/** Only the DSH Desktop helper may touch a bundle with this identifier. */
export function isSupportedBundleId(value) {
  return String(value || '').trim() === DESKTOP_ICON_APP_ID
}
