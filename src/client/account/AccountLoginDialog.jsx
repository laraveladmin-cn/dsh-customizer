import React, { useEffect, useState } from 'react'

import { isRtlLocale } from '../../shared/localize.js'
import { translateCode } from '../text.js'
import { Button, Spinner } from '../components/ui.jsx'
import { Modal } from '../components/Modal.jsx'

function errorText(t, error) {
  const code = error?.code || ''
  if (code) {
    const text = translateCode(t, code)
    if (text !== code) return text
  }
  return t('account.error.generic')
}

/** DSH-style “waiting for sign-in” dialog used by the sidebar Sign in item. */
export function AccountLoginDialog({
  t,
  locale,
  open,
  phase,
  authorizationUrl,
  error,
  onDismiss,
  onRetry,
}) {
  const [copyResult, setCopyResult] = useState(null)

  useEffect(() => {
    setCopyResult(null)
  }, [authorizationUrl, open])

  useEffect(() => {
    if (!copyResult) return undefined
    const timer = setTimeout(() => setCopyResult(null), 2000)
    return () => clearTimeout(timer)
  }, [copyResult])

  if (!open) return null
  const failed = phase === 'error'
  const waiting = phase === 'starting' || phase === 'waiting'
  const title = failed ? t('account.login.failedTitle') : t('account.login.title')
  const copyLabel = copyResult === 'copied'
    ? t('account.login.copied')
    : copyResult === 'failed'
      ? t('account.login.copyFailed')
      : t('account.login.copyLink')

  async function copyLink() {
    if (!authorizationUrl || typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyResult('failed')
      return
    }
    try {
      await navigator.clipboard.writeText(authorizationUrl)
      setCopyResult('copied')
    } catch {
      setCopyResult('failed')
    }
  }

  return (
    <Modal
      title={title}
      titleId="dc-account-login-title"
      closeLabel={t('support.close')}
      onClose={onDismiss}
      initialFocusId="dc-account-login-cancel"
      className="dc-account-login-dialog"
    >
      <div dir={isRtlLocale(locale) ? 'rtl' : 'ltr'}>
        <p className="dc-account-login-description">
          {waiting ? (
            <>
              {t('account.login.prompt')}
              <button
                type="button"
                className="dc-account-login-link"
                disabled={!authorizationUrl}
                onClick={copyLink}
              >
                {copyLabel}
              </button>
              {t('account.login.hint')}
            </>
          ) : errorText(t, error)}
        </p>
        <div className="dc-account-login-actions">
          {failed ? (
            <>
              <Button id="dc-account-login-cancel" variant="secondary" onClick={onDismiss}>
                {t('button.cancel')}
              </Button>
              <Button variant="primary" onClick={onRetry}>
                {t('button.retry')}
              </Button>
            </>
          ) : (
            <>
              <Button id="dc-account-login-cancel" variant="secondary" onClick={onDismiss}>
                {t('button.cancel')}
              </Button>
              <Button variant="primary" busy aria-label={t('account.authorizing')}>
                <Spinner />
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
