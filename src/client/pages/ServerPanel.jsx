import React, { useEffect, useState } from 'react'

import { applyServer, previewBootstrap } from '../api.js'
import { apiErrorText } from '../text.js'
import { Button, Field, Notice, TextArea, TextInput } from '../components/ui.jsx'
import { ConfigSummary } from '../components/ConfigSummary.jsx'
import { ServerDocsPanel } from '../components/ServerDocsPanel.jsx'

export function ServerPanel({
  t,
  activeLocale,
  snapshot,
  serviceUrl,
  trustedOrigins,
  onServiceUrlChange,
  onTrustedOriginsChange,
  onRefresh,
  docs,
  active = true,
}) {
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState(null)
  const [verifying, setVerifying] = useState(false)
  const [applying, setApplying] = useState(false)

  const effective = snapshot?.effective
  const savedUrl = snapshot?.config?.serviceUrl || ''

  useEffect(() => {
    setPreview(null)
    setError(null)
  }, [serviceUrl, trustedOrigins])

  useEffect(() => {
    if (!active) {
      setPreview(null)
      setError(null)
    }
  }, [active])

  function resetFeedback() {
    setPreview(null)
    setError(null)
  }

  async function verify() {
    resetFeedback()
    setVerifying(true)
    try {
      const result = await previewBootstrap({ serviceUrl, trustedOrigins })
      setPreview(result.preview)
    } catch (error) {
      setError(error)
    } finally {
      setVerifying(false)
    }
  }

  async function apply() {
    setApplying(true)
    setError(null)
    try {
      await applyServer({ serviceUrl, trustedOrigins })
      setPreview(null)
      await onRefresh({ notice: { tone: 'success', key: 'page.savedServer' } })
    } catch (error) {
      setError(error)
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
          placeholder="https://crm.example.com/custom/bootstrap"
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
        <Button variant={preview ? 'secondary' : 'primary'} busy={verifying} disabled={applying} onClick={verify}>
          {verifying ? t('button.verifying') : t('button.verify')}
        </Button>
      </div>
      {error && (
        <Notice tone="error" title={t('server.errorTitle')}>{apiErrorText(t, error)}</Notice>
      )}
      {preview && (
        <section className="dc-preview" aria-live="polite">
          <h4>{t('server.previewTitle')}</h4>
          <p className="dc-muted">{t('server.previewNote')}</p>
          {previewNotice}
          <ConfigSummary
            t={t}
            config={preview.config}
            login={{ complete: true, missingKeys: [] }}
            activeLocale={activeLocale}
            source="server"
          />
          <div className="dc-actions">
            <Button variant="primary" busy={applying} disabled={verifying} onClick={apply}>
              {applying ? t('button.applying') : t('button.apply')}
            </Button>
            <Button variant="secondary" disabled={applying} onClick={() => setPreview(null)}>
              {t('button.editAddress')}
            </Button>
          </div>
        </section>
      )}
      <ServerDocsPanel t={t} docs={docs} />
    </div>
  )
}
