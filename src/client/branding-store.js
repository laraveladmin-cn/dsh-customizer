/**
 * Application-level branding state for the DSH main interface.
 *
 * The store reads only the plugin Host state route. It never touches the DSH
 * profile or another plugin's DOM. Configuration saves notify it through the
 * shared window event, and failures keep the last successfully applied brand.
 */

import { CONFIG_CHANGED_EVENT } from '../shared/constants.js'
import {
  buildBrandingSnapshot,
  emptyBrandingSnapshot,
} from '../shared/branding.js'
import { getState } from './api.js'

export function createBrandingStore(options = {}) {
  const {
    loadState = getState,
    getLocale = () => '',
    subscribeLocale,
    target = typeof window !== 'undefined' ? window : undefined,
    documentTarget = target?.document,
    eventName = CONFIG_CHANGED_EVENT,
    retryMs = 4000,
    setTimeoutImpl = setTimeout,
    clearTimeoutImpl = clearTimeout,
  } = options

  let started = false
  let disposed = false
  let ready = false
  let data = null
  let error = null
  let activeController
  let sequence = 0
  let unsubscribeLocale = () => {}
  let retryTimer = null
  let snapshot = emptyBrandingSnapshot(readLocale(), { ready: false })
  const listeners = new Set()

  function readLocale() {
    try {
      return getLocale() || ''
    } catch {
      return ''
    }
  }

  function rebuild() {
    snapshot = buildBrandingSnapshot(data, readLocale(), { ready, error })
    for (const listener of [...listeners]) {
      try { listener() } catch { /* keep other subscribers alive */ }
    }
  }

  function clearRetry() {
    if (retryTimer === null) return
    try { clearTimeoutImpl(retryTimer) } catch { /* ignore */ }
    retryTimer = null
  }

  function scheduleRetry() {
    if (disposed || retryTimer !== null) return
    retryTimer = setTimeoutImpl(() => {
      retryTimer = null
      void refresh()
    }, retryMs)
    retryTimer?.unref?.()
  }

  async function refresh() {
    if (disposed) return
    activeController?.abort()
    const controller = new AbortController()
    activeController = controller
    const token = ++sequence
    try {
      const next = await loadState(controller.signal)
      if (disposed || token !== sequence || controller.signal.aborted) return
      clearRetry()
      data = next
      error = null
      ready = true
    } catch (caught) {
      if (disposed || token !== sequence || controller.signal.aborted) return
      // A missing plugin route means the bundle was disabled or removed even
      // if the browser retained this client module. Clear the applied brand
      // so slots fall back to DSH instead of leaving stale custom UI behind.
      if (caught?.status === 404 || caught?.code === 'HTTP_404') {
        data = null
        error = null
        if (!disposed) scheduleRetry()
      } else {
        error = caught
      }
      ready = true
    } finally {
      if (activeController === controller) activeController = undefined
    }
    if (!disposed) rebuild()
  }

  function handleRefresh() {
    void refresh()
  }

  function handleVisibility() {
    if (documentTarget?.visibilityState === 'visible') void refresh()
  }

  function start() {
    if (started || disposed) return Promise.resolve()
    started = true
    try {
      unsubscribeLocale = subscribeLocale?.(() => {
        if (disposed) return
        if (readLocale() !== snapshot.locale) rebuild()
      }) || (() => {})
    } catch {
      unsubscribeLocale = () => {}
    }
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
    activeController?.abort()
    activeController = undefined
    try { unsubscribeLocale() } catch { /* already disposed */ }
    unsubscribeLocale = () => {}
    target?.removeEventListener(eventName, handleRefresh)
    target?.removeEventListener('focus', handleRefresh)
    target?.removeEventListener('pageshow', handleRefresh)
    documentTarget?.removeEventListener('visibilitychange', handleVisibility)
    clearRetry()
    listeners.clear()
  }

  return {
    start,
    refresh,
    dispose,
    subscribe,
    getSnapshot: () => snapshot,
  }
}
