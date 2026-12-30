import React, { useCallback, useEffect, useRef, useState } from 'react'

import {
  cancelAccount,
  getAccountState,
  logoutAccount,
  notifyAccountChanged,
  startAccount,
  syncAccount,
} from '../api.js'
import { Button, Notice, Spinner } from '../components/ui.jsx'
import { formatDate, translateCode } from '../text.js'
import { isRtlLocale } from '../../shared/localize.js'
import { accountSyncLabel } from './status.js'
import css from '../styles/account.css'
import controlsCss from '../styles/controls.css'

const POLL_MS = 3000

function localizedError(t, error) {
  const code = error?.code || ''
  if (code) {
    const text = translateCode(t, code)
    if (text !== code) return text
  }
  return t('account.error.generic')
}

function stateFromResponse(response) {
  return response?.state && typeof response.state === 'object' ? response.state : null
}

function AccountGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.8-3.5 3.5-5.6 7-5.6s6.2 2.1 7 5.6" />
    </svg>
  )
}

function ModelGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
      <path d="M9 2.8v3.2M15 2.8v3.2M9 18v3.2M15 18v3.2M2.8 9H6M2.8 15H6M18 9h3.2M18 15h3.2" />
    </svg>
  )
}

function ServerGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="6.5" rx="2" />
      <rect x="4" y="13.5" width="16" height="6.5" rx="2" />
      <path d="M7.5 7.2h.01M7.5 16.8h.01" />
    </svg>
  )
}

function SkillGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5l2.1 4.6 5 .7-3.6 3.6.8 5.1-4.3-2.4-4.3 2.4.8-5.1L4.9 8.8l5-.7L12 3.5Z" />
    </svg>
  )
}

export function AccountPage({ t, locale, loginCopy, appName }) {
  const [state, setState] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [busy, setBusy] = useState('')
  const [pendingUrl, setPendingUrl] = useState('')
  const mounted = useRef(true)
  const requestSequence = useRef(0)

  const refresh = useCallback(async (signal) => {
    const sequence = ++requestSequence.current
    try {
      const response = await getAccountState(signal)
      if (!mounted.current || sequence !== requestSequence.current) return
      const next = stateFromResponse(response)
      if (next) setState(next)
      setLoadError(null)
      notifyAccountChanged()
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) return
      if (!mounted.current || sequence !== requestSequence.current) return
      setLoadError(error)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    const controller = new AbortController()
    void refresh(controller.signal)
    return () => {
      mounted.current = false
      controller.abort()
    }
  }, [refresh])

  useEffect(() => {
    if (state?.phase === 'authorizing' || state?.sync?.status === 'syncing') {
      const timer = window.setInterval(() => { void refresh() }, POLL_MS)
      return () => window.clearInterval(timer)
    }
    return undefined
  }, [refresh, state?.phase, state?.sync?.status])

  useEffect(() => {
    const handleRefresh = () => { void refresh() }
    window.addEventListener('focus', handleRefresh)
    window.addEventListener('pageshow', handleRefresh)
    return () => {
      window.removeEventListener('focus', handleRefresh)
      window.removeEventListener('pageshow', handleRefresh)
    }
  }, [refresh])

  async function run(action, operation) {
    if (busy) return
    setBusy(action)
    setActionError(null)
    try {
      const response = await operation()
      if (!mounted.current) return
      const next = stateFromResponse(response)
      if (next) setState(next)
      if (action !== 'cancel') setPendingUrl('')
      notifyAccountChanged()
    } catch (error) {
      if (mounted.current) setActionError(error)
    } finally {
      if (mounted.current) setBusy('')
      void refresh()
    }
  }

  async function login() {
    if (busy) return
    setBusy('start')
    setActionError(null)
    setPendingUrl('')
    let popup = null
    try {
      // Open within the click gesture so popup blockers do not reject the later navigation.
      popup = window.open('about:blank', '_blank')
      if (popup) popup.opener = null
    } catch {
      popup = null
    }
    try {
      const response = await startAccount(locale)
      if (!mounted.current) return
      const next = stateFromResponse(response)
      if (next) setState(next)
      notifyAccountChanged()
      const authorizationUrl = typeof response?.authorizationUrl === 'string' ? response.authorizationUrl : ''
      if (!next && authorizationUrl) setState((current) => ({ ...(current || {}), phase: 'authorizing' }))
      if (authorizationUrl) {
        if (popup) {
          try {
            popup.location.replace(authorizationUrl)
          } catch {
            try { popup.close() } catch { /* ignore */ }
            try { window.open(authorizationUrl, '_blank', 'noopener,noreferrer') } catch { /* ignore */ }
          }
        } else {
          try { window.open(authorizationUrl, '_blank', 'noopener,noreferrer') } catch { /* ignore */ }
          setPendingUrl(authorizationUrl)
        }
      }
    } catch (error) {
      try { popup?.close() } catch { /* ignore */ }
      if (mounted.current) setActionError(error)
    } finally {
      if (mounted.current) setBusy('')
      void refresh()
    }
  }

  const direction = isRtlLocale(locale) ? 'rtl' : 'ltr'
  const phase = state?.phase || 'signed-out'
  const account = state?.account
  const sync = state?.sync || {}
  const model = state?.model || {}
  const mcpServers = Array.isArray(state?.mcpServers) ? state.mcpServers : []
  const skills = Array.isArray(state?.skills) ? state.skills : []
  const errorText = actionError ? localizedError(t, actionError) : (loadError ? localizedError(t, loadError) : '')
  const copy = loginCopy && typeof loginCopy === 'object' ? loginCopy : {}
  const brandLabel = typeof appName === 'string' && appName.trim() ? appName.trim() : t('account.nav')
  const heading = copy.heading || t('account.title', { name: brandLabel })
  const description = copy.description || t('account.description', { name: brandLabel })
  const loginLabel = copy.buttonLabel || t('account.action.login', { name: brandLabel })

  if (!state && !errorText) {
    return (
      <section className="dc-account" data-dsh-customizer-account="" dir={direction} aria-labelledby="dc-account-title">
        <style>{css}{controlsCss}</style>
        <div className="dc-account-loading">
          <Spinner />
          <span>{t('account.loading')}</span>
        </div>
      </section>
    )
  }

  const statusPill = phase === 'authorized'
    ? { tone: 'success', label: t('account.signedInAnonymous') }
    : phase === 'authorizing'
      ? { tone: 'accent', label: t('account.login.title') }
      : phase === 'error'
        ? { tone: 'danger', label: t('account.login.failedTitle') }
        : { tone: 'muted', label: t('account.signedOut') }
  const syncTone = sync.status === 'error'
    ? 'danger'
    : sync.status === 'ok'
      ? 'success'
      : sync.status === 'syncing'
        ? 'accent'
        : 'muted'
  const syncText = accountSyncLabel(t, sync)
  const initial = account?.displayName
    ? (Array.from(String(account.displayName).trim())[0] || '·').toLocaleUpperCase()
    : '·'

  return (
    <section className="dc-account" data-dsh-customizer-account="" dir={direction} aria-labelledby="dc-account-title">
      <style>{css}{controlsCss}</style>
      <header className="dc-account-head">
        <div className="dc-account-identity">
          <div className="dc-account-avatar" data-signed-in={phase === 'authorized'}>
            {phase === 'authorized' && account?.avatarUrl
              ? <img src={account.avatarUrl} alt="" />
              : phase === 'authorized'
                ? <span>{initial}</span>
                : <AccountGlyph />}
          </div>
          <div className="dc-account-heading">
            <div className="dc-account-title-row">
              <h3 className="dc-account-title" id="dc-account-title">{heading}</h3>
              <span className={`dc-account-pill dc-account-pill-${statusPill.tone}`}>
                <span className="dc-account-pill-dot" aria-hidden="true" />
                {statusPill.label}
              </span>
            </div>
            <p className="dc-account-description">{description}</p>
            {phase === 'authorized' && account?.displayName && (
              <p className="dc-account-user">{account.displayName}</p>
            )}
          </div>
        </div>
        <div className="dc-account-actions">
          {(phase === 'signed-out' || phase === 'error') && (
            <Button variant="primary" size="sm" busy={busy === 'start'} disabled={Boolean(busy)} onClick={login}>
              {loginLabel}
            </Button>
          )}
          {phase === 'authorizing' && (
            <Button size="sm" busy={busy === 'cancel'} disabled={Boolean(busy)} onClick={() => run('cancel', cancelAccount)}>
              {t('account.action.cancel')}
            </Button>
          )}
          {phase === 'authorized' && (
            <>
              <Button variant="primary" size="sm" busy={busy === 'sync'} disabled={Boolean(busy)} onClick={() => run('sync', syncAccount)}>
                {t('account.action.sync')}
              </Button>
              <Button variant="danger" size="sm" busy={busy === 'logout'} disabled={Boolean(busy)} onClick={() => run('logout', logoutAccount)}>
                {t('account.action.logout')}
              </Button>
            </>
          )}
        </div>
      </header>

      {phase === 'authorized' && (
        <>
          <div className="dc-account-grid">
            <div className="dc-account-tile" data-tone={model.available ? 'success' : 'muted'}>
              <span className="dc-account-tile-icon"><ModelGlyph /></span>
              <div className="dc-account-tile-text">
                <p className="dc-account-tile-value">
                  {model.available
                    ? t('account.model', { model: model.model || t('account.unknown') })
                    : t('account.modelUnavailable')}
                </p>
                {model.available && model.provider && (
                  <p className="dc-account-tile-sub">{model.provider}</p>
                )}
              </div>
            </div>
            <div className="dc-account-tile">
              <span className="dc-account-tile-icon"><ServerGlyph /></span>
              <p className="dc-account-tile-value">{t('account.mcpCount', { count: mcpServers.length })}</p>
            </div>
            <div className="dc-account-tile">
              <span className="dc-account-tile-icon"><SkillGlyph /></span>
              <p className="dc-account-tile-value">{t('account.skillCount', { count: skills.length })}</p>
            </div>
          </div>
          <div className="dc-account-syncbar" data-tone={syncTone}>
            <span className="dc-account-sync-status">
              <span className="dc-account-sync-dot" aria-hidden="true" />
              {syncText}
            </span>
            {sync.lastSuccessAt && (
              <span className="dc-account-last-sync">
                {t('account.lastSync', { time: formatDate(sync.lastSuccessAt, locale) })}
              </span>
            )}
          </div>
        </>
      )}

      {phase === 'authorizing' && (
        <div className="dc-account-waiting">
          <Spinner />
          <div className="dc-account-waiting-text">
            <p className="dc-account-waiting-title">{t('account.authorizing')}</p>
            {pendingUrl && (
              <a className="dc-account-link" href={pendingUrl} target="_blank" rel="noreferrer">
                {t('account.action.open')}
              </a>
            )}
          </div>
        </div>
      )}

      {errorText && (
        <Notice tone="error" action={<Button size="sm" onClick={() => { setActionError(null); setLoadError(null); void refresh() }}>{t('button.retry')}</Button>}>
          {errorText}
        </Notice>
      )}
    </section>
  )
}
