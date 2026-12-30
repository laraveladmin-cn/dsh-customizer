import test from 'node:test'
import assert from 'node:assert/strict'

import { validateBootstrap } from '../../src/shared/bootstrap.js'
import { baseBootstrap, SERVICE_URL, TRUSTED_ORIGIN } from '../helpers/fixtures.js'

test('valid bootstrap is normalized with defaults and relative image URLs resolved', () => {
  const result = validateBootstrap(baseBootstrap(), { serviceUrl: SERVICE_URL, trustedOrigins: [] })
  assert.equal(result.ok, true)
  assert.equal(result.config.revision, 12)
  assert.equal(result.config.ui.accountEntry, 'custom')
  assert.equal(result.config.branding.logo.light, 'https://custom.example.com/assets/logo-light.png')
  assert.equal(result.config.branding.heroHeadline.default, '欢迎使用星桥')
  assert.equal(result.config.branding.heroHeadline.translations.en, 'Welcome to Xingqiao')
  const withDefaults = structuredClone(baseBootstrap())
  delete withDefaults.ui
  delete withDefaults.sync
  const defaults = validateBootstrap(withDefaults, { serviceUrl: SERVICE_URL, trustedOrigins: [] })
  assert.equal(defaults.ok, true)
  assert.deepEqual(defaults.config.ui, { accountEntry: 'dsh' })
  assert.equal(defaults.config.sync.intervalSeconds, 300)
})

test('legacy ui.showDshAccountSettings is accepted and ignored', () => {
  const legacy = baseBootstrap({ ui: { accountEntry: 'dsh', showDshAccountSettings: false } })
  const result = validateBootstrap(legacy, { serviceUrl: SERVICE_URL, trustedOrigins: [] })
  assert.equal(result.ok, true)
  assert.deepEqual(result.config.ui, { accountEntry: 'dsh' })
})

test('bootstrap rejects incompatible versions, missing fields, invalid limits and bad URLs', () => {
  assert.equal(validateBootstrap(baseBootstrap({ contractVersion: '2.0' }), { serviceUrl: SERVICE_URL }).code, 'CONTRACT_VERSION_UNSUPPORTED')
  const missingName = structuredClone(baseBootstrap())
  delete missingName.branding.name
  assert.equal(validateBootstrap(missingName, { serviceUrl: SERVICE_URL }).code, 'BOOTSTRAP_INVALID_FIELD')
  assert.equal(validateBootstrap(baseBootstrap({ sync: { intervalSeconds: 10 } }), { serviceUrl: SERVICE_URL }).code, 'BOOTSTRAP_INVALID_FIELD')
  assert.equal(validateBootstrap(baseBootstrap({ ui: { accountEntry: 'other' } }), { serviceUrl: SERVICE_URL }).code, 'BOOTSTRAP_INVALID_FIELD')
  const badUrl = structuredClone(baseBootstrap())
  badUrl.auth.tokenUrl = 'http://example.com/token'
  assert.equal(validateBootstrap(badUrl, { serviceUrl: SERVICE_URL }).code, 'URL_HTTPS_REQUIRED')
  const badHeadline = baseBootstrap()
  badHeadline.branding.heroHeadline = { default: 42 }
  assert.equal(validateBootstrap(badHeadline, { serviceUrl: SERVICE_URL }).code, 'BOOTSTRAP_INVALID_FIELD')
  const longHeadline = baseBootstrap()
  longHeadline.branding.heroHeadline = { default: 'x'.repeat(1001) }
  assert.equal(validateBootstrap(longHeadline, { serviceUrl: SERVICE_URL }).code, 'BOOTSTRAP_INVALID_FIELD')
})

test('bootstrap endpoint and image origins must be same-origin or trusted', () => {
  const config = baseBootstrap()
  config.auth.tokenUrl = `${TRUSTED_ORIGIN}/oauth/token`
  assert.equal(validateBootstrap(config, { serviceUrl: SERVICE_URL, trustedOrigins: [] }).code, 'UNTRUSTED_ORIGIN')
  assert.equal(validateBootstrap(config, { serviceUrl: SERVICE_URL, trustedOrigins: [TRUSTED_ORIGIN] }).ok, true)
  const image = baseBootstrap()
  image.branding.logo.light = 'https://evil.example/logo.png'
  assert.equal(validateBootstrap(image, { serviceUrl: SERVICE_URL }).code, 'UNTRUSTED_ORIGIN')
})

test('bootstrap endpoint URLs may be root-relative and resolve against the service origin', () => {
  const config = baseBootstrap()
  config.auth.authorizationUrl = '/custom/oauth/authorize'
  config.auth.tokenUrl = '/custom/oauth/token'
  config.auth.revocationUrl = '/custom/oauth/revoke'
  config.auth.sessionRevokeUrl = '/custom/session/revoke'
  config.api.entitlementsUrl = '/custom/entitlements'
  const result = validateBootstrap(config, {
    serviceUrl: 'https://custom.example.com/custom/bootstrap',
  })
  assert.equal(result.ok, true)
  assert.equal(result.config.auth.authorizationUrl, 'https://custom.example.com/custom/oauth/authorize')
  assert.equal(result.config.auth.tokenUrl, 'https://custom.example.com/custom/oauth/token')
  assert.equal(result.config.auth.revocationUrl, 'https://custom.example.com/custom/oauth/revoke')
  assert.equal(result.config.auth.sessionRevokeUrl, 'https://custom.example.com/custom/session/revoke')
  assert.equal(result.config.api.entitlementsUrl, 'https://custom.example.com/custom/entitlements')

  const crossOrigin = baseBootstrap()
  crossOrigin.auth.tokenUrl = '//evil.example/token'
  assert.equal(validateBootstrap(crossOrigin, { serviceUrl: SERVICE_URL }).code, 'URL_INVALID')
})
