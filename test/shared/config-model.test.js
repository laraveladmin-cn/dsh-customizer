import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildManualEffectiveConfig,
  collectAssetRefs,
  createDefaultManualConfig,
  isManualConfigEmpty,
  loginState,
  normalizePluginConfig,
  validateManualInput,
} from '../../src/shared/config-model.js'
import {
  resolveLocalizedText,
  validateLocalizedText,
} from '../../src/shared/localize.js'
import { manualWithBrand } from '../helpers/fixtures.js'

const ASSET_ID = 'a'.repeat(64)

test('manual config defaults are complete and manual save requires a brand', () => {
  const manual = createDefaultManualConfig()
  assert.equal(isManualConfigEmpty(manual), true)
  assert.equal(isManualConfigEmpty({ branding: { name: { default: '星桥' } } }), false)
  assert.equal(isManualConfigEmpty({ sync: { intervalSeconds: 600 } }), false)
  assert.equal(manual.ui.accountEntry, 'dsh')
  assert.equal(manual.ui.showDshAccountSettings, true)
  assert.equal(manual.sync.intervalSeconds, 300)
  assert.equal(manual.branding.heroHeadline.default, '')
  const invalid = validateManualInput(manual)
  assert.equal(invalid.ok, false)
  assert.equal(invalid.errors['branding.name'], 'BRAND_REQUIRED')
  const valid = validateManualInput(manualWithBrand())
  assert.equal(valid.ok, true)
  assert.equal(valid.login.complete, false)
  assert.deepEqual(valid.login.missingKeys, ['clientId', 'authorizationUrl', 'tokenUrl', 'revocationUrl', 'sessionRevokeUrl', 'entitlementsUrl'])
})

test('manual config accepts URL and managed asset image refs and rejects malformed ones', () => {
  const manual = manualWithBrand()
  manual.branding.logo.light = `asset:${ASSET_ID}`
  manual.branding.favicon.light = 'https://cdn.example.com/favicon.png'
  const valid = validateManualInput(manual)
  assert.equal(valid.ok, true)
  assert.equal(valid.manual.branding.logo.light, `asset:${ASSET_ID}`)
  assert.equal(validateManualInput({ ...manual, branding: { ...manual.branding, logo: { light: 'asset:bad' } } }).errors['branding.logo.light'], 'ASSET_REF_INVALID')
  const remote = validateManualInput({ ...manual, branding: { ...manual.branding, logo: { light: 'http://example.com/logo.png' } } })
  assert.equal(remote.errors['branding.logo.light'], 'URL_HTTPS_REQUIRED')
  assert.deepEqual([...collectAssetRefs(valid.manual)], [ASSET_ID])
})

test('login completeness requires clientId and all five endpoints, scopes stays optional', () => {
  const manual = manualWithBrand()
  manual.auth.clientId = 'dsh-customizer-public'
  manual.auth.authorizationUrl = 'https://crm.example.com/authorize'
  manual.auth.tokenUrl = 'https://crm.example.com/token'
  manual.auth.revocationUrl = 'https://crm.example.com/revoke'
  manual.auth.sessionRevokeUrl = 'https://crm.example.com/session/revoke'
  manual.api.entitlementsUrl = 'https://crm.example.com/entitlements'
  const partial = structuredClone(manual)
  delete partial.api.entitlementsUrl
  assert.deepEqual(loginState(partial), { complete: false, missingKeys: ['entitlementsUrl'] })
  const valid = validateManualInput(manual)
  assert.equal(valid.login.complete, true)
  assert.equal(valid.ok, true)
  assert.equal(valid.manual.auth.scopes.length, 0)
  const effective = buildManualEffectiveConfig(valid.manual)
  assert.equal(effective.auth.tokenUrl, 'https://crm.example.com/token')
  assert.equal(effective.api.entitlementsUrl, 'https://crm.example.com/entitlements')
})

test('sync interval, UI enum and URL validation produce stable codes', () => {
  const manual = manualWithBrand()
  manual.sync.intervalSeconds = '10'
  manual.ui.accountEntry = 'other'
  manual.auth.tokenUrl = 'http://example.com/token'
  const result = validateManualInput(manual)
  assert.equal(result.errors['sync.intervalSeconds'], 'SYNC_INTERVAL_INVALID')
  assert.equal(result.errors['ui.accountEntry'], 'ACCOUNT_ENTRY_INVALID')
  assert.equal(result.errors['auth.tokenUrl'], 'URL_HTTPS_REQUIRED')
  manual.sync.intervalSeconds = '300'
  manual.ui.accountEntry = 'custom'
  manual.auth.tokenUrl = 'https://crm.example.com/token'
  assert.equal(validateManualInput(manual).ok, true)
})

test('manual effective config keeps brand-only mode and normalizes plugin sources', () => {
  const manual = manualWithBrand()
  manual.branding.pageTitle = { default: '页面标题' }
  manual.branding.heroHeadline = { default: '欢迎使用星桥 CRM' }
  manual.branding.loginCopy = { description: { default: '使用 CRM 登录' } }
  const effective = buildManualEffectiveConfig(manual)
  assert.equal(effective.branding.name.default, '星桥 CRM')
  assert.equal(effective.branding.pageTitle.default, '页面标题')
  assert.equal(effective.branding.heroHeadline.default, '欢迎使用星桥 CRM')
  assert.equal(effective.auth, undefined)
  const plugin = normalizePluginConfig({
    serviceUrl: 'https://crm.example.com/custom/bootstrap',
    trustedOrigins: 'https://auth.partner.example',
    manual,
  })
  assert.equal(plugin.trustedOrigins[0], 'https://auth.partner.example')
  assert.equal(plugin.serviceUrl, 'https://crm.example.com/custom/bootstrap')
})

test('manual hero headline is optional, length-limited, and omitted when empty', () => {
  const manual = manualWithBrand()
  manual.branding.heroHeadline = { default: 'x'.repeat(1001) }
  assert.equal(validateManualInput(manual).errors['branding.heroHeadline'], 'TEXT_TOO_LONG')
  manual.branding.heroHeadline = { default: '' }
  assert.equal(validateManualInput(manual).ok, true)
  assert.equal(buildManualEffectiveConfig(manual).branding.heroHeadline, undefined)
  manual.branding.heroHeadline = { default: '欢迎使用星桥 CRM' }
  assert.equal(buildManualEffectiveConfig(manual).branding.heroHeadline.default, '欢迎使用星桥 CRM')
})

test('LocalizedText validation and resolution follow exact/base/default order', () => {
  assert.equal(validateLocalizedText({ default: '品牌', translations: { 'zh-TW': '品牌', en: 'Brand' } }, { required: true }), null)
  assert.equal(validateLocalizedText({ default: '' }, { required: true }), 'TEXT_REQUIRED')
  assert.equal(validateLocalizedText({ default: 'x', translations: { default: 'y' } }), 'TEXT_LOCALE_INVALID')
  const value = { default: '星桥 CRM', translations: { 'zh-TW': '星橋 CRM', en: 'Xingqiao CRM' } }
  assert.equal(resolveLocalizedText(value, 'zh-CN'), '星桥 CRM')
  assert.equal(resolveLocalizedText(value, 'zh-TW'), '星橋 CRM')
  assert.equal(resolveLocalizedText(value, 'en-US'), 'Xingqiao CRM')
  assert.equal(resolveLocalizedText(value, 'ja'), '星桥 CRM')
})
