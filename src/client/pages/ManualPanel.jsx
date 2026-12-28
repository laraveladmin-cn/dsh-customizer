import React, { useRef, useState } from 'react'

import { applyManual } from '../api.js'
import {
  createDefaultManualConfig,
  loginState,
  validateManualInput,
} from '../../shared/config-model.js'
import { apiErrorText, translateCode } from '../text.js'
import { Button, Field, Notice, SelectInput, TextInput } from '../components/ui.jsx'
import { ImageField } from '../components/ImageField.jsx'

const LOGIN_LABEL_KEYS = {
  clientId: 'login.field.clientId',
  authorizationUrl: 'login.field.authorizationUrl',
  tokenUrl: 'login.field.tokenUrl',
  revocationUrl: 'login.field.revocationUrl',
  sessionRevokeUrl: 'login.field.sessionRevokeUrl',
  entitlementsUrl: 'login.field.entitlementsUrl',
}

const ERROR_FIELD_IDS = {
  'branding.name': 'dc-brand-name',
  'branding.pageTitle': 'dc-page-title',
  'branding.heroHeadline': 'dc-hero-headline',
  'branding.logo.light': 'dc-image-logo',
  'branding.favicon.light': 'dc-image-favicon',
  'ui.accountEntry': 'dc-account-entry',
  'ui.showDshAccountSettings': 'dc-show-settings',
  'sync.intervalSeconds': 'dc-sync-interval',
  'branding.loginCopy.description': 'dc-login-copy',
  'auth.clientId': 'dc-client-id',
  'auth.scopes': 'dc-scopes',
  'auth.authorizationUrl': 'dc-auth-url',
  'auth.tokenUrl': 'dc-token-url',
  'auth.revocationUrl': 'dc-revocation-url',
  'auth.sessionRevokeUrl': 'dc-session-revoke-url',
  'api.entitlementsUrl': 'dc-entitlements-url',
}
const ADVANCED_ERROR_PREFIXES = ['sync.', 'branding.loginCopy.', 'auth.', 'api.']

function updateAt(source, path, value) {
  const next = structuredClone(source)
  let node = next
  for (let i = 0; i < path.length - 1; i += 1) node = node[path[i]]
  node[path[path.length - 1]] = value
  return next
}

function LoginUrlField({ t, fieldKey, id, labelKey, value, onChange, errorCode }) {
  return (
    <Field
      id={id}
      label={t(labelKey)}
      t={t}
      error={errorCode ? translateCode(t, errorCode) : ''}
    >
      <TextInput
        id={id}
        type="url"
        dir="ltr"
        inputMode="url"
        spellCheck="false"
        autoComplete="off"
        placeholder="https://"
        value={value}
        onChange={(event) => onChange(fieldKey, event.target.value)}
      />
    </Field>
  )
}

export function ManualPanel({ t, snapshot, draft, onDraftChange, onRefresh }) {
  const [fieldErrors, setFieldErrors] = useState({})
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)
  const advancedRef = useRef(null)
  const login = loginState(draft)
  const missingLabels = login.missingKeys.map((key) => t(LOGIN_LABEL_KEYS[key])).filter(Boolean)
  const manual = draft || createDefaultManualConfig()
  const effective = snapshot?.effective

  function clearError(key) {
    setFieldErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  function setValue(path, value) {
    clearError(path)
    if (path.endsWith('.default')) clearError(path.slice(0, -'.default'.length))
    setSaveError(null)
    onDraftChange(updateAt(manual, path.split('.'), value))
  }

  function focusErrors(errors) {
    const keys = Object.keys(errors || {})
    if (keys.some((key) => ADVANCED_ERROR_PREFIXES.some((prefix) => key.startsWith(prefix)))) {
      if (advancedRef.current) advancedRef.current.open = true
    }
    const targetId = keys.map((key) => ERROR_FIELD_IDS[key]).find(Boolean)
    if (!targetId) return
    window.requestAnimationFrame(() => {
      const element = document.getElementById(targetId)
      if (!element) return
      element.focus({ preventScroll: true })
      element.scrollIntoView({ block: 'center' })
    })
  }

  function errorText(key) {
    return fieldErrors[key] ? translateCode(t, fieldErrors[key]) : ''
  }

  async function save() {
    setSaveError(null)
    const check = validateManualInput(manual)
    if (!check.ok) {
      setFieldErrors(check.errors)
      focusErrors(check.errors)
      return
    }
    setFieldErrors({})
    setSaving(true)
    try {
      await applyManual(manual)
      await onRefresh({ notice: { tone: 'success', key: 'page.savedManual' } })
    } catch (error) {
      if (error?.fieldErrors) {
        setFieldErrors(error.fieldErrors)
        focusErrors(error.fieldErrors)
      }
      else setSaveError(error)
    } finally {
      setSaving(false)
    }
  }

  let currentNotice = null
  if (effective?.source === 'server' && effective.configured) {
    currentNotice = <Notice tone="warn">{t('manual.notice.serverActive')}</Notice>
  } else if (effective?.source === 'manual' && effective.configured) {
    currentNotice = <Notice tone="info">{t('manual.notice.existing')}</Notice>
  }

  const inputError = (key) => errorText(key)
  return (
    <div className="dc-panel" role="tabpanel" id="dc-panel-manual" aria-labelledby="dc-tab-manual">
      <header className="dc-panel-head">
        <h3>{t('manual.title')}</h3>
      </header>
      {currentNotice}
      <div className="dc-form-grid">
        <Field
          id="dc-brand-name"
          label={t('manual.brandLabel')}
          required
          t={t}
          error={inputError('branding.name')}
        >
          <TextInput
            id="dc-brand-name"
            type="text"
            maxLength={1000}
            autoComplete="off"
            placeholder={t('manual.brandPlaceholder')}
            value={manual.branding.name.default || ''}
            onChange={(event) => setValue('branding.name.default', event.target.value)}
          />
        </Field>
        <Field
          id="dc-page-title"
          label={t('manual.pageTitleLabel')}
          optional
          t={t}
          error={inputError('branding.pageTitle')}
        >
          <TextInput
            id="dc-page-title"
            type="text"
            maxLength={1000}
            autoComplete="off"
            placeholder={t('manual.pageTitlePlaceholder')}
            value={manual.branding.pageTitle.default || ''}
            onChange={(event) => setValue('branding.pageTitle.default', event.target.value)}
          />
        </Field>
        <Field
          id="dc-hero-headline"
          label={t('manual.heroHeadlineLabel')}
          optional
          wide
          t={t}
          error={inputError('branding.heroHeadline')}
        >
          <TextInput
            id="dc-hero-headline"
            type="text"
            maxLength={1000}
            autoComplete="off"
            placeholder={t('manual.heroHeadlinePlaceholder')}
            value={manual.branding.heroHeadline.default || ''}
            onChange={(event) => setValue('branding.heroHeadline.default', event.target.value)}
          />
        </Field>
        <ImageField
          t={t}
          kind="logo"
          label={t('manual.logoLabel')}
          value={manual.branding.logo.light || ''}
          errorCode={fieldErrors['branding.logo.light']}
          onChange={(value) => setValue('branding.logo.light', value)}
        />
        <ImageField
          t={t}
          kind="favicon"
          label={t('manual.faviconLabel')}
          value={manual.branding.favicon.light || ''}
          errorCode={fieldErrors['branding.favicon.light']}
          onChange={(value) => setValue('branding.favicon.light', value)}
        />
        <Field id="dc-account-entry" label={t('manual.accountEntry')} t={t}>
          <SelectInput
            id="dc-account-entry"
            value={manual.ui.accountEntry}
            onChange={(event) => setValue('ui.accountEntry', event.target.value)}
          >
            <option value="dsh">{t('manual.accountDsh')}</option>
            <option value="custom">{t('manual.accountCustom')}</option>
          </SelectInput>
        </Field>
        <div className="dc-field">
          <span className="dc-label">{t('manual.settingsLabel')}</span>
          <label className="dc-check" htmlFor="dc-show-settings">
            <input
              id="dc-show-settings"
              type="checkbox"
              checked={manual.ui.showDshAccountSettings !== false}
              onChange={(event) => setValue('ui.showDshAccountSettings', event.target.checked)}
            />
            <span>{t('manual.showDsh')}</span>
          </label>
        </div>
      </div>
      <details className="dc-advanced" ref={advancedRef}>
        <summary>{t('manual.moreSummary')}</summary>
        <div className="dc-form-grid dc-form-grid-tight">
          <Field
            id="dc-sync-interval"
            label={t('manual.syncLabel')}
            hint={t('manual.syncOptional')}
            t={t}
            error={inputError('sync.intervalSeconds')}
          >
            <TextInput
              id="dc-sync-interval"
              type="number"
              dir="ltr"
              min={60}
              max={86400}
              step={1}
              inputMode="numeric"
              placeholder="300"
              value={manual.sync.intervalSeconds ?? ''}
              onChange={(event) => setValue('sync.intervalSeconds', event.target.value)}
            />
          </Field>
          <Field
            id="dc-login-copy"
            label={t('manual.loginCopyLabel')}
            optional
            t={t}
            error={inputError('branding.loginCopy.description')}
          >
            <TextInput
              id="dc-login-copy"
              type="text"
              maxLength={1000}
              autoComplete="off"
              placeholder={t('manual.loginCopyPlaceholder')}
              value={manual.branding.loginCopy.description.default || ''}
              onChange={(event) => setValue('branding.loginCopy.description.default', event.target.value)}
            />
          </Field>
        </div>
        <div className="dc-auth-head">
          <strong>{t('manual.authHead')}</strong>
          <span className="dc-label-optional">{t('manual.authAllRequired')}</span>
        </div>
        <p className="dc-hint">{t('manual.authHint')}</p>
        <Field id="dc-client-id" label={t('login.field.clientId')} t={t} error={inputError('auth.clientId')}>
          <TextInput
            id="dc-client-id"
            type="text"
            dir="ltr"
            spellCheck="false"
            autoComplete="off"
            placeholder={t('manual.clientPlaceholder')}
            value={manual.auth.clientId || ''}
            onChange={(event) => setValue('auth.clientId', event.target.value)}
          />
        </Field>
        <Field id="dc-scopes" label={t('login.field.scopes')} hint={t('manual.scopesOptional')} t={t} error={inputError('auth.scopes')}>
          <TextInput
            id="dc-scopes"
            type="text"
            dir="ltr"
            spellCheck="false"
            autoComplete="off"
            placeholder={t('manual.scopesPlaceholder')}
            value={(manual.auth.scopes || []).join(' ')}
            onChange={(event) => setValue('auth.scopes', event.target.value.split(/[\s,]+/).filter(Boolean))}
          />
        </Field>
        <LoginUrlField
          t={t}
          fieldKey="auth.authorizationUrl"
          id="dc-auth-url"
          labelKey="login.field.authorizationUrl"
          value={manual.auth.authorizationUrl || ''}
          onChange={setValue}
          errorCode={fieldErrors['auth.authorizationUrl']}
        />
        <LoginUrlField
          t={t}
          fieldKey="auth.tokenUrl"
          id="dc-token-url"
          labelKey="login.field.tokenUrl"
          value={manual.auth.tokenUrl || ''}
          onChange={setValue}
          errorCode={fieldErrors['auth.tokenUrl']}
        />
        <LoginUrlField
          t={t}
          fieldKey="auth.revocationUrl"
          id="dc-revocation-url"
          labelKey="login.field.revocationUrl"
          value={manual.auth.revocationUrl || ''}
          onChange={setValue}
          errorCode={fieldErrors['auth.revocationUrl']}
        />
        <LoginUrlField
          t={t}
          fieldKey="auth.sessionRevokeUrl"
          id="dc-session-revoke-url"
          labelKey="login.field.sessionRevokeUrl"
          value={manual.auth.sessionRevokeUrl || ''}
          onChange={setValue}
          errorCode={fieldErrors['auth.sessionRevokeUrl']}
        />
        <LoginUrlField
          t={t}
          fieldKey="api.entitlementsUrl"
          id="dc-entitlements-url"
          labelKey="login.field.entitlementsUrl"
          value={manual.api.entitlementsUrl || ''}
          onChange={setValue}
          errorCode={fieldErrors['api.entitlementsUrl']}
        />
        {missingLabels.length > 0 && (
          <Notice tone="info">{t('manual.loginMissing', { fields: missingLabels.join(t('common.listSeparator')) })}</Notice>
        )}
        <p className="dc-hint">{t('manual.moreNote')}</p>
      </details>
      {Object.keys(fieldErrors).length > 0 && <Notice tone="error">{t('VALIDATION_FAILED')}</Notice>}
      {saveError && <Notice tone="error">{apiErrorText(t, saveError)}</Notice>}
      <div className="dc-actions">
        <Button variant="primary" busy={saving} onClick={save}>
          {saving ? t('button.saving') : t('button.saveApply')}
        </Button>
        {!login.complete && <span className="dc-hint">{t('manual.brandOnlyHint')}</span>}
      </div>
    </div>
  )
}
