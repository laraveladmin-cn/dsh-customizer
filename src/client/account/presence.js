/** Tracks whether the plugin account is signed in; only that boolean drives UI visibility. */

import { ACCOUNT_CHANGED_EVENT } from '../../shared/constants.js'
import { getAccountState } from '../api.js'

/** @returns {boolean} whether a Host account-state response represents a signed-in account. */
export function isAccountAuthorized(payload) {
  return stateOf(payload)?.phase === 'authorized'
}

/** @returns {boolean} whether the custom-account onboarding modal should be shown. */
export function shouldShowCustomAccountOnboarding(snapshot) {
  return Boolean(snapshot?.ready && !snapshot.authorized)
}

function stateOf(payload) {
  return payload?.state && typeof payload.state === 'object' ? payload.state : payload
}

function phaseOf(payload) {
  const state = stateOf(payload)
  return typeof state?.phase === 'string' ? state.phase : ''
}

function accountOf(payload) {
  const raw = stateOf(payload)?.account
  if (!raw || typeof raw !== 'object') return null
  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    displayName: typeof raw.displayName === 'string' ? raw.displayName : '',
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : '',
  }
}

function sameAccount(left, right) {
  if (left === right) return true
  if (!left || !right) return false
  return left.id === right.id
    && left.displayName === right.displayName
    && left.avatarUrl === right.avatarUrl
}

/**
 * Small Host-backed presence store. It refreshes on account/config events,
 * focus/visibility and while an authorization attempt is pending.
 */
export function createAccountPresenceStore({
  loadAccount = getAccountState,
  target = typeof window !== 'undefined' ? window : undefined,
  documentTarget = target?.document,
  eventName = ACCOUNT_CHANGED_EVENT,
  pollMs = 3000,
  retryMs = 4000,
  setTimer = setInterval,
  clearTimer = clearInterval,
  setTimeoutImpl = setTimeout,
  clearTimeoutImpl = clearTimeout,
} = {}) {
  let started = false
  let disposed = false
  let sequence = 0
  let controller
  let timer
  let retryTimer
  let snapshot = { ready: false, authorized: false, phase: '', account: null }
  const listeners = new Set()

  function publish(next) {
    if (next.authorized === snapshot.authorized
      && next.phase === snapshot.phase
      && next.ready === snapshot.ready
      && sameAccount(next.account, snapshot.account)) return
    snapshot = next
    for (const listener of [...listeners]) {
      try { listener() } catch { /* keep other subscribers alive */ }
    }
  }

  function stopPolling() {
    if (timer === undefined) return
    try { clearTimer(timer) } catch { /* ignore */ }
    timer = undefined
  }

  function clearRetry() {
    if (retryTimer === undefined) return
    try { clearTimeoutImpl(retryTimer) } catch { /* ignore */ }
    retryTimer = undefined
  }

  function scheduleRetry() {
    if (disposed || retryTimer !== undefined) return
    retryTimer = setTimeoutImpl(() => {
      retryTimer = undefined
      if (!disposed) void refresh()
    }, retryMs)
    retryTimer?.unref?.()
  }

  function syncPolling(phase) {
    if (phase === 'authorizing' && timer === undefined && typeof setTimer === 'function') {
      timer = setTimer(() => { void refresh() }, pollMs)
    } else if (phase !== 'authorizing') {
      stopPolling()
    }
  }

  async function refresh() {
    if (disposed) return
    controller?.abort()
    const request = new AbortController()
    controller = request
    const token = ++sequence
    try {
      const response = await loadAccount(request.signal)
      if (disposed || token !== sequence || request.signal.aborted) return
      const phase = phaseOf(response)
      clearRetry()
      publish({
        ready: true,
        authorized: isAccountAuthorized(response),
        phase,
        account: accountOf(response),
      })
      syncPolling(phase)
    } catch (error) {
      if (disposed || token !== sequence || request.signal.aborted || error?.name === 'AbortError') return
      if (error?.status === 404 || error?.code === 'HTTP_404') {
        publish({ ready: false, authorized: false, phase: '', account: null })
        scheduleRetry()
      } else if (!snapshot.ready) {
        scheduleRetry()
      }
      syncPolling('')
    } finally {
      if (controller === request) controller = undefined
    }
  }

  function handleRefresh() { void refresh() }
  function handleVisibility() {
    if (documentTarget?.visibilityState === 'visible') void refresh()
  }

  function start() {
    if (started || disposed) return Promise.resolve()
    started = true
    target?.addEventListener(eventName, handleRefresh)
    target?.addEventListener('focus', handleRefresh)
    target?.addEventListener('pageshow', handleRefresh)
    documentTarget?.addEventListener('visibilitychange', handleVisibility)
    return refresh()
  }

  function subscribe(listener) {
    if (disposed || typeof listener !== 'function') return () => {}
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    sequence += 1
    controller?.abort()
    controller = undefined
    stopPolling()
    clearRetry()
    target?.removeEventListener(eventName, handleRefresh)
    target?.removeEventListener('focus', handleRefresh)
    target?.removeEventListener('pageshow', handleRefresh)
    documentTarget?.removeEventListener('visibilitychange', handleVisibility)
    listeners.clear()
  }

  return {
    start,
    refresh,
    subscribe,
    dispose,
    getSnapshot: () => snapshot,
  }
}
