import React, { useState } from 'react'

import { localeDisplayNameParts } from '../../shared/locale-names.js'
import { resolveLocalizedText } from '../../shared/localize.js'
import { isCustomAccountEntry } from '../../shared/branding.js'
import { useImageSource } from './use-image-source.js'
import { Tag } from './ui.jsx'

export function ConfigSummary({ t, config, login, activeLocale, source }) {
  const logoSrc = useImageSource(config?.branding?.logo?.light)
  const [failedSrc, setFailedSrc] = useState('')
  if (!config) return null
  const brandName = resolveLocalizedText(config.branding?.name, activeLocale) || t('summary.unnamedBrand')
  const pageTitle = resolveLocalizedText(config.branding?.pageTitle, activeLocale) || brandName
  const heroHeadline = resolveLocalizedText(config.branding?.heroHeadline, activeLocale)
  const custom = isCustomAccountEntry(config.ui)
  const isServer = source === 'server' || (typeof config.contractVersion === 'string' && Number.isInteger(config.revision))
  const supportedLanguages = isServer ? (config.locales?.supported || []) : []
  const status = login || { complete: true, missingKeys: [] }
  const loginLabel = status.complete
    ? t('summary.loginEnabled')
    : status.missingKeys?.length
      ? t('summary.loginDisabledMissing', { count: status.missingKeys.length })
      : t('summary.loginDisabledBrandOnly')
  const initial = Array.from(brandName)[0] || '·'
  return (
    <div className="dc-summary">
      <div className="dc-brand-row">
        <span className="dc-brand-mark">
          {logoSrc && failedSrc !== logoSrc ? (
            <img
              className="dc-brand-logo-image"
              src={logoSrc}
              alt={brandName}
              onError={() => setFailedSrc(logoSrc)}
            />
          ) : initial}
        </span>
        <span className="dc-brand-copy">
          <strong>{brandName}</strong>
          <span>{t('summary.pageTitlePrefix')}{pageTitle}</span>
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
          <dd><Tag tone={custom ? 'accent' : 'neutral'}>{custom ? t('summary.accountCustom') : t('summary.accountDsh')}</Tag></dd>
        </div>
        <div>
          <dt>{t('summary.syncInterval')}</dt>
          <dd>{t('summary.seconds', { n: config.sync?.intervalSeconds ?? 300 })}</dd>
        </div>
        <div>
          <dt>{t('summary.accountLogin')}</dt>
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
        <div className="dc-fact-wide dc-facts-languages">
          <dt>{t('summary.languages')}</dt>
          <dd>
            {isServer && supportedLanguages.length > 0 ? (
              <ul className="dc-language-list">
                {supportedLanguages.map((tag, index) => {
                  const parts = localeDisplayNameParts(tag, activeLocale)
                  return (
                    <li
                      key={`${tag}-${index}`}
                      className="dc-language-chip"
                      lang={tag}
                      dir="auto"
                      title={tag}
                    >
                      <span className="dc-language-native" lang={tag} dir="auto">{parts.native}</span>
                      {parts.localized && (
                        <span className="dc-language-localized" lang={activeLocale} dir="auto">
                          ({parts.localized})
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <span>{t('summary.manualLanguage')}</span>
            )}
          </dd>
        </div>
      </dl>
    </div>
  )
}
