import React, { useCallback, useEffect, useRef, useState } from 'react'

import {
  getDocs,
  getState,
  notifyConfigChanged,
  removeConfig,
} from '../api.js'
import {
  createDefaultManualConfig,
  normalizeManualConfig,
} from '../../shared/config-model.js'
import { apiErrorText } from '../text.js'
import { Button, Notice, Spinner, Tag } from '../components/ui.jsx'
import { ConfigSummary } from '../components/ConfigSummary.jsx'
import { DesktopIconPanel } from '../components/DesktopIconPanel.jsx'
import { GuidePanel } from '../components/GuidePanel.jsx'
import { SupportPanel } from '../components/SupportPanel.jsx'
import { isRtlLocale } from '../../shared/localize.js'
import {
  clearConfigPageState,
  readConfigPageState,
  writeConfigPageState,
} from '../config-page-state.js'
import { draftsFromSnapshot, initialMode } from '../config-draft.js'
import { ServerPanel } from './ServerPanel.jsx'
import { ManualPanel } from './ManualPanel.jsx'

export function ConfigPage({ t, locale }) {
  const [restored] = useState(readConfigPageState)
  const [phase, setPhase] = useState('loading')
  const [snapshot, setSnapshot] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [mode, setMode] = useState(restored?.mode || 'server')
  const [serverDraft, setServerDraft] = useState(
    () => restored?.server || { serviceUrl: '', trustedOrigins: '' },
  )
  const [manualDraft, setManualDraft] = useState(
    () => restored?.manual || createDefaultManualConfig(),
  )
  const [serverPreview, setServerPreview] = useState(restored?.preview || null)
  const [serverError, setServerError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removeError, setRemoveError] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [docs, setDocs] = useState({ url: null, version: null, error: null, loading: true })
  const initialized = useRef(Boolean(restored))
  const draftRestored = useRef(Boolean(restored))
  const noticeRef = useRef(null)
  const serverTabRef = useRef(null)
  const manualTabRef = useRef(null)

  const applySnapshot = useCallback((data, { resetDrafts = false } = {}) => {
    const drafts = draftsFromSnapshot(data)
    setSnapshot(data)
    if (resetDrafts || !draftRestored.current) {
      setServerDraft(drafts.server)
      setManualDraft(drafts.manual)
    }
    draftRestored.current = true
    setPhase('ready')
  }, [])

  const load = useCallback(async (signal) => {
    setLoadError(null)
    const data = await getState(signal)
    if (signal?.aborted) return
    applySnapshot(data)
    if (!initialized.current) {
      initialized.current = true
      setMode(initialMode(data))
    }
  }, [applySnapshot])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).catch((error) => {
      if (error?.name === 'AbortError' || controller.signal.aborted) return
      setLoadError(error)
      setPhase('error')
    })
    return () => controller.abort()
  }, [load])

  useEffect(() => {
    const controller = new AbortController()
    getDocs(controller.signal)
      .then((data) => setDocs({ url: data.url || null, version: data.version || null, error: null, loading: false }))
      .catch((error) => {
        if (error?.name === 'AbortError' || controller.signal.aborted) return
        setDocs({ url: null, version: null, error, loading: false })
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!notice || !noticeRef.current) return
    noticeRef.current.focus({ preventScroll: true })
    noticeRef.current.scrollIntoView({ block: 'nearest' })
  }, [notice])

  useEffect(() => {
    if (!confirmRemove) return
    window.requestAnimationFrame(() => document.getElementById('dc-confirm-remove')?.focus())
  }, [confirmRemove])

  useEffect(() => {
    if (phase !== 'ready' || !snapshot) return
    const saved = draftsFromSnapshot(snapshot)
    const dirty = mode !== initialMode(snapshot)
      || serverDraft.serviceUrl !== saved.server.serviceUrl
      || serverDraft.trustedOrigins !== saved.server.trustedOrigins
      || JSON.stringify(normalizeManualConfig(manualDraft)) !== JSON.stringify(saved.manual)
    if (!dirty && !serverPreview) {
      clearConfigPageState()
      return
    }
    writeConfigPageState({
      mode,
      server: serverDraft,
      manual: manualDraft,
      preview: serverPreview,
    })
  }, [phase, snapshot, mode, serverDraft, manualDraft, serverPreview])

  const refresh = useCallback(async (options = {}) => {
    const data = await getState()
    applySnapshot(data, { resetDrafts: true })
    setServerPreview(null)
    setServerError(null)
    setConfirmRemove(false)
    setRemoveError(null)
    setNotice(options.notice || null)
    notifyConfigChanged()
  }, [applySnapshot])

  async function reload() {
    setPhase('loading')
    try {
      await load()
      setNotice(null)
    } catch (error) {
      setLoadError(error)
      setPhase('error')
    }
  }

  async function remove() {
    setRemoving(true)
    setRemoveError(null)
    try {
      await removeConfig()
      await refresh({ notice: { tone: 'success', key: 'page.removed' } })
    } catch (error) {
      setRemoveError(error)
    } finally {
      setRemoving(false)
    }
  }

  function switchMode(next, focus = false) {
    if (next === mode) {
      if (focus) (next === 'server' ? serverTabRef : manualTabRef).current?.focus()
      return
    }
    setMode(next)
    setNotice(null)
    setConfirmRemove(false)
    setRemoveError(null)
    if (focus) {
      window.requestAnimationFrame(() => {
        const tab = next === 'server' ? serverTabRef : manualTabRef
        tab.current?.focus()
      })
    }
  }

  function handleTabsKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home'
      ? 'server'
      : event.key === 'End'
        ? 'manual'
        : mode === 'server' ? 'manual' : 'server'
    switchMode(next, true)
  }

  function cancelRemove() {
    setConfirmRemove(false)
    window.requestAnimationFrame(() => document.getElementById('dc-remove-config')?.focus())
  }

  const effective = snapshot?.effective
  const configured = Boolean(effective?.configured && effective?.config)
  const sourceLabel = configured
    ? effective.source === 'server' ? t('page.status.server') : t('page.status.manual')
    : t('page.status.notConfigured')
  const canRemove = Boolean(snapshot?.config?.serviceUrl || configured)
  const desktopBrandKey = configured ? JSON.stringify(effective.config?.branding?.logo || {}) : ''
  const direction = isRtlLocale(locale) ? 'rtl' : 'ltr'

  if (phase === 'loading') {
    return (
      <div className="dc-root" data-dsh-customizer="" dir={direction}>
        <div className="dc-loading"><Spinner /><span>{t('page.loading')}</span></div>
      </div>
    )
  }

  if (phase === 'error' || !snapshot) {
    return (
      <div className="dc-root" data-dsh-customizer="" dir={direction}>
        <Notice
          tone="error"
          title={t('page.loadErrorTitle')}
          action={<Button size="sm" onClick={reload}>{t('button.retry')}</Button>}
        >
          {apiErrorText(t, loadError)}
        </Notice>
      </div>
    )
  }

  return (
    <div className="dc-root" data-dsh-customizer="" dir={direction}>
      <div className="dc-topline">
        <div
          className="dc-tabs"
          role="tablist"
          aria-label={t('page.tabsAria')}
          onKeyDown={handleTabsKeyDown}
        >
          <button
            type="button"
            role="tab"
            id="dc-tab-server"
            ref={serverTabRef}
            tabIndex={mode === 'server' ? 0 : -1}
            aria-selected={mode === 'server'}
            aria-controls="dc-panel-server"
            className="dc-tab"
            onClick={() => switchMode('server')}
          >
            <span className="dc-tab-text">
              <span className="dc-tab-title">{t('page.tabs.server')}</span>
              <span className="dc-tab-desc">{t('server.lede')}</span>
            </span>
            <span className="dc-tab-radio" aria-hidden="true" />
          </button>
          <button
            type="button"
            role="tab"
            id="dc-tab-manual"
            ref={manualTabRef}
            tabIndex={mode === 'manual' ? 0 : -1}
            aria-selected={mode === 'manual'}
            aria-controls="dc-panel-manual"
            className="dc-tab"
            onClick={() => switchMode('manual')}
          >
            <span className="dc-tab-text">
              <span className="dc-tab-title">{t('page.tabs.manual')}</span>
              <span className="dc-tab-desc">{t('manual.lede')}</span>
            </span>
            <span className="dc-tab-radio" aria-hidden="true" />
          </button>
        </div>
      </div>
      {notice && (
        <div ref={noticeRef} className="dc-notice-anchor" tabIndex={-1}>
          <Notice tone={notice.tone}>{t(notice.key)}</Notice>
        </div>
      )}
      <section className="dc-active" aria-labelledby="dc-active-title">
        <div className="dc-section-head">
          <h3 id="dc-active-title">{t('page.active.title')}</h3>
          <Tag tone={configured ? (effective.source === 'server' ? 'accent' : 'success') : 'neutral'}>{sourceLabel}</Tag>
        </div>
        {configured ? (
          <>
            {effective.stale && <Notice tone="warn">{t('server.staleNotice')}</Notice>}
            <ConfigSummary
              t={t}
              config={effective.config}
              login={effective.login}
              activeLocale={locale}
              source={effective.source}
            />
          </>
        ) : (
          <div className="dc-active-empty">
            {effective?.error && <Notice tone="error">{apiErrorText(t, effective.error)}</Notice>}
            <p className="dc-muted">{t('page.active.none')}</p>
          </div>
        )}
        {(confirmRemove || removeError) && (
          <div className="dc-remove-zone">
            {confirmRemove && (
              <div className="dc-confirm" onKeyDown={(event) => { if (event.key === 'Escape') cancelRemove() }}>
                <p>{t('confirm.remove')}</p>
                <div className="dc-actions">
                  <Button id="dc-confirm-remove" size="sm" variant="danger" busy={removing} onClick={remove}>{t('button.confirmRemove')}</Button>
                  <Button size="sm" variant="secondary" disabled={removing} onClick={cancelRemove}>{t('button.cancel')}</Button>
                </div>
              </div>
            )}
            {removeError && <Notice tone="error">{apiErrorText(t, removeError)}</Notice>}
          </div>
        )}
        {canRemove && !confirmRemove && (
          <div className="dc-actions">
            <Button id="dc-remove-config" size="sm" variant="danger" onClick={() => { setRemoveError(null); setConfirmRemove(true) }}>
              {t('button.removeConfig')}
            </Button>
          </div>
        )}
      </section>
      <DesktopIconPanel t={t} brandKey={desktopBrandKey} />
      <GuidePanel t={t} />
      <div className={mode === 'server' ? 'dc-mode-panel dc-mode-panel-active' : 'dc-mode-panel'} hidden={mode !== 'server'}>
        <ServerPanel
          t={t}
          activeLocale={locale}
          snapshot={snapshot}
          serviceUrl={serverDraft.serviceUrl}
          trustedOrigins={serverDraft.trustedOrigins}
          preview={serverPreview}
          onPreviewChange={setServerPreview}
          error={serverError}
          onErrorChange={setServerError}
          onServiceUrlChange={(value) => {
            setNotice(null)
            setServerError(null)
            setServerPreview(null)
            setServerDraft((draft) => ({ ...draft, serviceUrl: value }))
          }}
          onTrustedOriginsChange={(value) => {
            setNotice(null)
            setServerError(null)
            setServerPreview(null)
            setServerDraft((draft) => ({ ...draft, trustedOrigins: value }))
          }}
          onRefresh={refresh}
          docs={docs}
        />
      </div>
      <div className={mode === 'manual' ? 'dc-mode-panel dc-mode-panel-active' : 'dc-mode-panel'} hidden={mode !== 'manual'}>
        <ManualPanel
          t={t}
          snapshot={snapshot}
          draft={manualDraft}
          onDraftChange={(value) => { setNotice(null); setManualDraft(value) }}
          onRefresh={refresh}
        />
      </div>
      <SupportPanel t={t} version={docs.version} />
    </div>
  )
}
