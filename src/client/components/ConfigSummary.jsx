import React from 'react'

import { resolveLocalizedText } from '../../shared/localize.js'
import { isAssetRef } from '../api.js'
import { AssetImage } from './AssetImage.jsx'
import { Tag } from './ui.jsx'

export function ConfigSummary({ t, config, login, activeLocale, source }) {
  if (!config) return null
  const brandName = resolveLocalizedText(config.branding?.name, activeLocale) || t('summary.unnamedBrand')
  const pageTitle = resolveLocalizedText(config.branding?.pageTitle, activeLocale) || brandName
  const heroHeadline = resolveLocalizedText(config.branding?.heroHeadline, activeLocale)
  const custom = config.ui?.accountEntry === 'custom'
  const showSettings = config.ui?.showDshAccountSettings !== false
  const isServer = source === 'server' || (typeof config.contractVersion === 'string' && Number.isInteger(config.revision))
  const language = isServer
    ? (config.locales?.supported || []).join(' / ')
    : t('summary.manualLanguage')
  const status = login || { complete: true, missingKeys: [] }
  const loginLabel = status.complete
    ? t('summary.loginEnabled')
    : status.missingKeys?.length
      ? t('summary.loginDisabledMissing', { count: status.missingKeys.length })
      : t('summary.loginDisabledBrandOnly')
  const logo = config.branding?.logo?.light
  const initial = Array.from(brandName)[0] || '·'
  return (
    <div className="dc-summary">
      <div className="dc-brand-row">
        <span className="dc-brand-mark" aria-hidden="true">
          {isAssetRef(logo) ? <AssetImage value={logo} alt="" className="dc-brand-logo-image" /> : initial}
        </span>
        <span className="dc-brand-copy">
          <strong>{brandName}</strong>
          <span>{t('summary.pageTitlePrefix')}{pageTitle}{language ? ` · ${language}` : ''}</span>
        </span>
      </div>
      <dl className="dc-facts">
        <div>
          <dt>{t('summary.heroHeadline')}</dt>
          <dd>{heroHeadline || t('summary.heroHeadlineDefault')}</dd>
        </div>
        <div>
          <dt>{t('summary.accountEntry')}</dt>
          <dd><Tag tone={custom ? 'accent' : 'neutral'}>{custom ? t('summary.accountCustom') : t('summary.accountDsh')}</Tag></dd>
        </div>
        <div>
          <dt>{t('summary.accountSettings')}</dt>
          <dd><Tag tone={showSettings ? 'success' : 'warn'}>{showSettings ? t('summary.show') : t('summary.hide')}</Tag></dd>
        </div>
        <div>
          <dt>{t('summary.syncInterval')}</dt>
          <dd>{t('summary.seconds', { n: config.sync?.intervalSeconds ?? 300 })}</dd>
        </div>
        <div>
          <dt>{t('summary.crmLogin')}</dt>
          <dd><Tag tone={status.complete ? 'success' : 'warn'}>{loginLabel}</Tag></dd>
        </div>
        <div>
          <dt>{t('summary.source')}</dt>
          <dd>
            {isServer
              ? t('summary.sourceServer', { contract: config.contractVersion || '1.0', revision: config.revision ?? '' })
              : t('summary.sourceManual')}
          </dd>
        </div>
      </dl>
    </div>
  )
}
