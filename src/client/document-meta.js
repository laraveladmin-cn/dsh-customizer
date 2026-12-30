/**
 * Apply deployment branding to browser-owned document metadata.
 *
 * DSH 0.4.0-rc.1 has no public runtime slot for the browser title or favicon,
 * so this compatibility shim changes only the document's own <title> and a
 * plugin-owned <link rel="icon">. Existing DSH icon links are left untouched
 * (the plugin link is appended last and removed again on disable/unload).
 */

import { assetUrl, isAssetRef } from './api.js'
import { usableImageRef } from '../shared/branding.js'

const FAVICON_ATTR = 'data-dsh-customizer-favicon'

function schemeFromTheme(getTheme) {
  try {
    const scheme = getTheme?.()?.active?.colorScheme
    return scheme === 'dark' || scheme === 'light' ? scheme : null
  } catch {
    return null
  }
}

function darkFromMedia(documentTarget) {
  try {
    const view = documentTarget?.defaultView
    return Boolean(view?.matchMedia?.('(prefers-color-scheme: dark)')?.matches)
  } catch {
    return false
  }
}

/**
 * @param {object} options
 * @param {{getSnapshot:() => object, subscribe:(fn:() => void) => () => void}} options.runtime
 * @param {{subscribeTheme?: (fn:() => void) => () => void, getTheme?: () => object}} options
 */
export function createDocumentMetaRuntime({
  runtime,
  documentTarget = typeof document !== 'undefined' ? document : undefined,
  getTheme,
  subscribeTheme,
  fetchImpl = (...args) => fetch(...args),
  createObjectURL = (blob) => URL.createObjectURL(blob),
  revokeObjectURL = (url) => URL.revokeObjectURL(url),
  reportError = () => {},
} = {}) {
  if (!runtime || !documentTarget || !documentTarget.head || typeof documentTarget.createElement !== 'function') {
    return { apply() {}, dispose() {} }
  }

  const originalTitle = documentTarget.title
  let snapshot = runtime.getSnapshot()
  let link = null
  let objectUrl = ''
  let activeController
  let sequence = 0
  let faviconKey = ''
  let disposed = false

  function desiredTitle() {
    if (!snapshot?.configured) return ''
    return String(snapshot.pageTitle || snapshot.name || '').trim()
  }

  function applyTitle() {
    const title = desiredTitle()
    const next = title || originalTitle
    if (documentTarget.title !== next) documentTarget.title = next
  }

  function isDark() {
    const scheme = schemeFromTheme(getTheme)
    return scheme === null ? darkFromMedia(documentTarget) : scheme === 'dark'
  }

  function revokeObjectUrl() {
    if (!objectUrl) return
    try { revokeObjectURL(objectUrl) } catch { /* already revoked */ }
    objectUrl = ''
  }

  function removeFavicon() {
    activeController?.abort()
    activeController = undefined
    faviconKey = ''
    try { link?.remove?.() } catch { /* already detached */ }
    link = null
    revokeObjectUrl()
  }

  function ensureLink() {
    if (link && documentTarget.head.contains?.(link)) return link
    try {
      const created = documentTarget.createElement('link')
      created.setAttribute('rel', 'icon')
      created.setAttribute(FAVICON_ATTR, '')
      documentTarget.head.appendChild(created)
      link = created
      return link
    } catch {
      return null
    }
  }

  async function applyFavicon() {
    if (disposed) return
    const configured = Boolean(snapshot?.configured)
    const favicon = snapshot?.favicon || {}
    const ref = configured
      ? (isDark() ? (usableImageRef(favicon.dark) || usableImageRef(favicon.light)) : usableImageRef(favicon.light))
      : ''
    const key = ref || ''
    if (key === faviconKey) return
    activeController?.abort()
    activeController = undefined
    revokeObjectUrl()
    if (!ref) {
      removeFavicon()
      return
    }
    faviconKey = key
    const currentSequence = ++sequence
    const controller = new AbortController()
    activeController = controller
    const element = ensureLink()
    if (!element) {
      faviconKey = ''
      return
    }

    if (!isAssetRef(ref)) {
      element.setAttribute('href', ref)
      return
    }

    try {
      const response = await fetchImpl(assetUrl(ref), {
        credentials: 'same-origin',
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('favicon')
      const blob = await response.blob()
      if (disposed || controller.signal.aborted || currentSequence !== sequence) return
      const nextObjectUrl = createObjectURL(blob)
      if (!element) {
        try { revokeObjectURL(nextObjectUrl) } catch { /* ignore */ }
        return
      }
      revokeObjectUrl()
      objectUrl = nextObjectUrl
      element.setAttribute('href', objectUrl)
    } catch {
      if (!controller.signal.aborted && currentSequence === sequence) {
        faviconKey = ''
        removeFavicon()
        reportError()
      }
    }
  }

  function refresh() {
    if (disposed) return
    snapshot = runtime.getSnapshot()
    applyTitle()
    void applyFavicon()
  }

  let unsubscribeRuntime = () => {}
  let unsubscribeTheme = () => {}
  try {
    unsubscribeRuntime = runtime.subscribe(refresh) || (() => {})
  } catch {
    unsubscribeRuntime = () => {}
  }
  try {
    unsubscribeTheme = typeof subscribeTheme === 'function' ? (subscribeTheme(refresh) || (() => {})) : (() => {})
  } catch {
    unsubscribeTheme = () => {}
  }
  refresh()

  return {
    apply: refresh,
    dispose() {
      if (disposed) return
      disposed = true
      sequence += 1
      try { unsubscribeRuntime() } catch { /* ignore */ }
      try { unsubscribeTheme() } catch { /* ignore */ }
      removeFavicon()
      if (documentTarget.title !== originalTitle) documentTarget.title = originalTitle
    },
  }
}
