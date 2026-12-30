import { useCallback, useEffect, useRef, useState } from 'react'

import {
  cancelAccount,
  getAccountState,
  notifyAccountChanged,
  startAccount,
} from '../api.js'

const POLL_MS = 3000

function readState(response) {
  return response?.state && typeof response.state === 'object' ? response.state : response
}

function openPopup() {
  if (typeof window === 'undefined') return null
  try {
    const popup = window.open('about:blank', '_blank')
    if (popup) popup.opener = null
    return popup
  } catch {
    return null
  }
}

function closePopup(popup) {
  try { popup?.close?.() } catch { /* popup already closed or blocked */ }
}

function navigateAuthorization(popup, url) {
  if (!url) return
  if (popup && !popup.closed) {
    try {
      popup.location.replace(url)
      return
    } catch {
      closePopup(popup)
    }
  }
  // DSH Desktop denies window.open('about:blank') but handles an http(s)
  // window.open through Electron's shell.openExternal. Web browsers keep the
  // already preopened tab above and use this only when the preopen was blocked.
  try {
    window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    /* The dialog keeps the copy-link fallback available. */
  }
}

/**
 * Owns the Host OAuth attempt started from the sidebar menu. The popup is
 * opened inside the click gesture, the authorization URL is navigated into
 * it, and the Host state is polled until the browser callback completes.
 */
export function useAccountLogin({ locale = '', onAuthorized } = {}) {
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState('idle')
  const [authorizationUrl, setAuthorizationUrl] = useState('')
  const [error, setError] = useState(null)
  const popupRef = useRef(null)
  const mountedRef = useRef(true)
  const sequenceRef = useRef(0)
  const onAuthorizedRef = useRef(onAuthorized)
  onAuthorizedRef.current = onAuthorized

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      sequenceRef.current += 1
      closePopup(popupRef.current)
      popupRef.current = null
    }
  }, [])

  const begin = useCallback(async () => {
    if (!mountedRef.current) return
    const sequence = ++sequenceRef.current
    closePopup(popupRef.current)
    setOpen(true)
    setPhase('starting')
    setAuthorizationUrl('')
    setError(null)
    const popup = openPopup()
    popupRef.current = popup
    try {
      const response = await startAccount(locale)
      if (!mountedRef.current || sequence !== sequenceRef.current) {
        closePopup(popup)
        return
      }
      const url = typeof response?.authorizationUrl === 'string' ? response.authorizationUrl : ''
      if (!url) {
        closePopup(popup)
        popupRef.current = null
        setError({ code: 'AUTH_URL_INVALID' })
        setPhase('error')
        return
      }
      setAuthorizationUrl(url)
      setPhase('waiting')
      notifyAccountChanged()
      if (popup) {
        navigateAuthorization(popup, url)
      } else {
        navigateAuthorization(null, url)
      }
    } catch (caught) {
      if (!mountedRef.current || sequence !== sequenceRef.current) return
      closePopup(popup)
      popupRef.current = null
      setError(caught)
      setPhase('error')
    }
  }, [locale])

  const dismiss = useCallback(async () => {
    sequenceRef.current += 1
    closePopup(popupRef.current)
    popupRef.current = null
    setOpen(false)
    setPhase('idle')
    setAuthorizationUrl('')
    setError(null)
    notifyAccountChanged()
    try { await cancelAccount() } catch { /* closing is local; a retry supersedes the stale attempt */ }
  }, [])

  const retry = useCallback(() => {
    void begin()
  }, [begin])

  useEffect(() => {
    if (!open || phase !== 'waiting') return undefined
    const sequence = sequenceRef.current
    let stopped = false
    const check = async () => {
      if (stopped) return
      try {
        const response = await getAccountState()
        if (stopped || !mountedRef.current || sequence !== sequenceRef.current) return
        const state = readState(response)
        if (state?.phase === 'authorized') {
          stopped = true
          closePopup(popupRef.current)
          popupRef.current = null
          setOpen(false)
          setPhase('idle')
          setAuthorizationUrl('')
          setError(null)
          notifyAccountChanged()
          onAuthorizedRef.current?.()
        } else if (state?.phase === 'error') {
          stopped = true
          closePopup(popupRef.current)
          popupRef.current = null
          setError({ code: state?.sync?.errorCode || 'AUTH_FAILED' })
          setPhase('error')
        }
      } catch {
        /* Keep waiting for the next poll or foreground refresh. */
      }
    }
    const timer = setInterval(() => { void check() }, POLL_MS)
    const onFocus = () => { void check() }
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onFocus)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onFocus)
    }
  }, [open, phase])

  return { open, phase, authorizationUrl, error, begin, dismiss, retry }
}
