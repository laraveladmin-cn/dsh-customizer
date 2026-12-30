import React, { useEffect, useRef, useState } from 'react'

import { isRtlLocale } from '../../shared/localize.js'
import { AccountPage } from './AccountPage.jsx'
import { shouldShowCustomAccountOnboarding } from './presence.js'
import { usePresenceSnapshot } from './use-presence.js'

/**
 * Replaces DSH's official first-run DeepSeek sign-in/API-key prompt while the
 * custom system account mode is active. It reuses the plugin account page for
 * all login, cancellation and error handling, and stays mounted (rendering
 * null) once satisfied so DSH's official prompt cannot take over the step.
 */
export function AccountOnboarding({ t, locale, presence, loginCopy, appName }) {
  const snapshot = usePresenceSnapshot(presence)
  const [dismissed, setDismissed] = useState(false)
  const dialogRef = useRef(null)
  const visible = !dismissed && shouldShowCustomAccountOnboarding(snapshot)

  useEffect(() => {
    if (!visible) return undefined
    const previous = typeof document !== 'undefined' ? document.activeElement : null
    dialogRef.current?.focus?.()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setDismissed(true)
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = [...dialogRef.current.querySelectorAll(
        'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )].filter((element) => !element.disabled && element.offsetParent !== null)
      if (focusable.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previous && typeof previous.focus === 'function') previous.focus()
    }
  }, [visible])

  if (!visible) return null
  const closeLabel = t('support.close')
  return (
    <div className="dc-account-onboarding">
      <div
        ref={dialogRef}
        className="dc-account-onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dc-account-title"
        tabIndex={-1}
        dir={isRtlLocale(locale) ? 'rtl' : 'ltr'}
      >
        <button
          type="button"
          className="dc-account-onboarding-close"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={() => setDismissed(true)}
        >
          ×
        </button>
        <AccountPage t={t} locale={locale} loginCopy={loginCopy} appName={appName} />
      </div>
    </div>
  )
}
