import React, { useCallback, useEffect, useState } from 'react'

import { desktopIconAction, getDesktopIcon } from '../api.js'
import { apiErrorText, translateCode } from '../text.js'
import { Button, Notice, Spinner, Tag } from './ui.jsx'

const MODE_LABELS = {
  default: 'desktop.status.default',
  applied: 'desktop.status.applied',
  pendingApply: 'desktop.status.pendingApply',
  pendingRestore: 'desktop.status.pendingRestore',
  failed: 'desktop.status.failed',
}

const MODE_TONES = {
  default: 'neutral',
  applied: 'success',
  pendingApply: 'accent',
  pendingRestore: 'accent',
  failed: 'warn',
}

export function DesktopIconPanel({ t, brandKey = '' }) {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState('')

  const load = useCallback(async (signal) => {
    setLoading(true)
    setError(null)
    try {
      const data = await getDesktopIcon(signal)
      if (signal?.aborted) return
      setStatus(data.state)
    } catch (caught) {
      if (caught?.name === 'AbortError' || signal?.aborted) return
      setError(caught)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, brandKey])

  async function run(action) {
    setBusy(action)
    setError(null)
    try {
      const data = await desktopIconAction(action)
      setStatus(data.state)
    } catch (caught) {
      setError(caught)
      try {
        const refreshed = await getDesktopIcon()
        setStatus(refreshed.state)
      } catch { /* keep the last known status */ }
    } finally {
      setBusy('')
    }
  }

  const supported = Boolean(status?.supported)
  const mode = status?.mode || 'default'
  const labelKey = supported ? (MODE_LABELS[mode] || MODE_LABELS.default) : 'desktop.status.unsupported'

  return (
    <section className="dc-desktop" aria-labelledby="dc-desktop-title">
      <div className="dc-section-head">
        <h3 id="dc-desktop-title">{t('desktop.title')}</h3>
        <Tag tone={supported ? (MODE_TONES[mode] || 'neutral') : 'neutral'}>{t(labelKey)}</Tag>
      </div>
      <p className="dc-muted">{t('desktop.lede')}</p>
      {loading && !status && (
        <div className="dc-desktop-loading"><Spinner /><span>{t('page.loading')}</span></div>
      )}
      {error && (
        <Notice
          tone="error"
          action={<Button size="sm" onClick={() => load()}>{t('button.retry')}</Button>}
        >
          {apiErrorText(t, error)}
        </Notice>
      )}
      {status && !supported && (
        <Notice tone="warn">{translateCode(t, status.reason || 'DESKTOP_ICON_UNAVAILABLE')}</Notice>
      )}
      {status && (
        <>
          {supported && <p className="dc-hint">{t('desktop.hint')}</p>}
          {supported && !status.configured && (
            <Notice tone="info">{translateCode(t, 'DESKTOP_ICON_CONFIG_REQUIRED')}</Notice>
          )}
          {supported && status.configured && !status.hasLogo && (
            <Notice tone="info">{t('desktop.logoRequired')}</Notice>
          )}
          {mode === 'pendingApply' && (
            <Notice tone="info">{t('desktop.pendingApplyNote')}</Notice>
          )}
          {mode === 'pendingRestore' && (
            <Notice tone="info">{t('desktop.pendingRestoreNote')}</Notice>
          )}
          {mode === 'applied' && (
            <Notice tone="success">{t('desktop.appliedNote')}</Notice>
          )}
          {mode === 'applied' && !status.upToDate && (
            <Notice tone="warn">{t('desktop.outdated')}</Notice>
          )}
          {status.lastError && (
            <Notice tone="error">{translateCode(t, status.lastError)}</Notice>
          )}
          {supported && (
            <div className="dc-actions">
              {status.canCancel ? (
                <Button
                  size="sm"
                  variant="secondary"
                  busy={busy === 'cancel'}
                  onClick={() => run('cancel')}
                >
                  {t('button.cancelDesktopIcon')}
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!status.canApply}
                    busy={busy === 'apply'}
                    onClick={() => run('apply')}
                  >
                    {mode === 'applied' ? t('button.reapplyDesktopIcon') : t('button.applyDesktopIcon')}
                  </Button>
                  {status.canRestore && (
                    <Button
                      size="sm"
                      variant="secondary"
                      busy={busy === 'restore'}
                      onClick={() => run('restore')}
                    >
                      {t('button.restoreDesktopIcon')}
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
