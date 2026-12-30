import React, { useState } from 'react'

import { applyServer, previewBootstrap } from '../api.js'
import { apiErrorText } from '../text.js'
import { Button, Field, Notice, TextArea, TextInput } from '../components/ui.jsx'
import { ApplyPreviewDialog } from '../components/ApplyPreviewDialog.jsx'
import { ServerDocsPanel } from '../components/ServerDocsPanel.jsx'

export function ServerPanel({
  t,
  activeLocale,
  snapshot,
  serviceUrl,
  trustedOrigins,
  preview,
  onPreviewChange,
  error,
  onErrorChange,
  onServiceUrlChange,
  onTrustedOriginsChange,
  onRefresh,
  docs,
}) {
  const [verifying, setVerifying] = useState(false)
  const [applying, setApplying] = useState(false)

  const effective = snapshot?.effective
  const savedUrl = snapshot?.config?.serviceUrl || ''

  function resetFeedback() {
    onPreviewChange(null)
    onErrorChange(null)
  }

  function closePreview() {
    if (applying) return
    resetFeedback()
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => document.getElementById('dc-verify-button')?.focus())
    }
  }

  async function verify() {
    resetFeedback()
    setVerifying(true)
    try {
      const result = await previewBootstrap({ serviceUrl, trustedOrigins })
      onPreviewChange(result.preview)
    } catch (error) {
      onErrorChange(error)
    } finally {
      setVerifying(false)
    }
  }

  async function apply() {
    setApplying(true)
    onErrorChange(null)
    try {
      await applyServer({ serviceUrl, trustedOrigins })
      onPreviewChange(null)
      await onRefresh({ notice: { tone: 'success', key: 'page.savedServer' } })
    } catch (error) {
      onErrorChange(error)
    } finally {
      setApplying(false)
    }
  }

  let currentNotice = null
  if (effective?.source === 'server' && effective.configured) {
    if (effective.stale) {
      currentNotice = (
        <Notice tone="warn" title={t('server.currentNotice', { revision: effective.revision })}>
          {t('server.staleNotice')}
        </Notice>
      )
    } else {
      currentNotice = <Notice tone="info">{t('server.currentNotice', { revision: effective.revision })}</Notice>
    }
  } else if (effective?.source === 'manual' && effective.configured) {
    currentNotice = <Notice tone="warn">{t('server.manualActiveNotice')}</Notice>
  }

  let previewNotice = null
  if (preview) {
    if (effective?.source === 'manual' && effective.configured) {
      previewNotice = (
        <Notice tone="warn" title={t('server.previewFromManualTitle')}>
          {t('server.previewFromManualText')}
        </Notice>
      )
    } else if (effective?.source === 'server' && effective.configured) {
      const changed = savedUrl !== serviceUrl.trim()
      previewNotice = changed ? (
        <Notice tone="warn" title={t('server.previewChangedTitle')}>{t('server.previewChangedText')}</Notice>
      ) : (
        <Notice tone="info" title={t('server.previewExistingSame', { revision: effective.revision })}>
          {t('server.previewReplacing')}
        </Notice>
      )
    }
  }

  return (
    <div className="dc-panel" role="tabpanel" id="dc-panel-server" aria-labelledby="dc-tab-server">
      <header className="dc-panel-head">
        <h3>{t('server.title')}</h3>
      </header>
      {currentNotice}
      <Field id="dc-service-url" label={t('server.urlLabel')} required t={t}>
        <TextInput
          id="dc-service-url"
          type="url"
          dir="ltr"
          inputMode="url"
          spellCheck="false"
          autoComplete="off"
          placeholder="https://custom.example.com/custom/bootstrap"
          value={serviceUrl}
          onChange={(event) => { resetFeedback(); onServiceUrlChange(event.target.value) }}
        />
      </Field>
      <details className="dc-advanced">
        <summary>{t('server.trustedOriginsLabel')}</summary>
        <Field id="dc-trusted-origins" label={t('server.trustedOriginsLabel')} hint={t('server.trustedOriginsHint')} t={t}>
          <TextArea
            id="dc-trusted-origins"
            dir="ltr"
            spellCheck="false"
            placeholder={t('server.trustedPlaceholder')}
            value={trustedOrigins}
            onChange={(event) => { resetFeedback(); onTrustedOriginsChange(event.target.value) }}
          />
        </Field>
      </details>
      <p className="dc-hint">{t('server.verifyHint')}</p>
      <div className="dc-actions">
        <Button id="dc-verify-button" variant={preview ? 'secondary' : 'primary'} busy={verifying} disabled={applying} onClick={verify}>
          {verifying ? t('button.verifying') : t('button.verify')}
        </Button>
      </div>
      {error && !preview && (
        <Notice tone="error" title={t('server.errorTitle')}>{apiErrorText(t, error)}</Notice>
      )}
      {preview && (
        <ApplyPreviewDialog
          t={t}
          activeLocale={activeLocale}
          preview={preview}
          previewNotice={previewNotice}
          error={error}
          applying={applying}
          verifying={verifying}
          onApply={apply}
          onClose={closePreview}
        />
      )}
      <ServerDocsPanel t={t} docs={docs} />
    </div>
  )
}
