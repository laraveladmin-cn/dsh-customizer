import test from 'node:test'
import assert from 'node:assert/strict'

import {
  normalizeTrustedOrigins,
  validateManualUrl,
  validateServerImageUrl,
  validateServiceUrl,
  validateTrustedEndpoint,
} from '../../src/shared/url-policy.js'
import { SERVICE_URL, TRUSTED_ORIGIN } from '../helpers/fixtures.js'

test('serviceUrl requires HTTPS or loopback HTTP and forbids credentials/query/fragment', () => {
  assert.equal(validateServiceUrl(SERVICE_URL).ok, true)
  assert.equal(validateServiceUrl('http://127.0.0.1:3000/config').ok, true)
  assert.equal(validateServiceUrl('http://example.com/config').code, 'SERVICE_URL_HTTPS_REQUIRED')
  assert.equal(validateServiceUrl('https://user:pass@example.com/config').code, 'SERVICE_URL_CREDENTIALS')
  assert.equal(validateServiceUrl('https://example.com/config?x=1').code, 'SERVICE_URL_QUERY')
  assert.equal(validateServiceUrl('https://example.com/config#x').code, 'SERVICE_URL_FRAGMENT')
  assert.equal(validateServiceUrl('').code, 'SERVICE_URL_REQUIRED')
  assert.equal(validateServiceUrl('not-a-url').code, 'SERVICE_URL_INVALID')
})

test('manual URLs may be empty and accept absolute HTTPS', () => {
  assert.equal(validateManualUrl('').ok, true)
  assert.equal(validateManualUrl('https://custom.example.com/a').ok, true)
  assert.equal(validateManualUrl('http://localhost:8080/a').ok, true)
  assert.equal(validateManualUrl('http://custom.example.com/a').code, 'URL_HTTPS_REQUIRED')
  assert.equal(validateManualUrl('https://u:p@custom.example.com/a').code, 'URL_CREDENTIALS')
})

test('trusted origins are normalized and endpoints must be same-origin or trusted', () => {
  const normalized = normalizeTrustedOrigins('https://auth.partner.example\nhttps://auth.partner.example/')
  assert.deepEqual(normalized, { ok: true, origins: [TRUSTED_ORIGIN] })
  assert.equal(normalizeTrustedOrigins('http://example.com').ok, false)
  assert.equal(validateTrustedEndpoint(`${TRUSTED_ORIGIN}/oauth/token`, {
    serviceUrl: SERVICE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
  }).ok, true)
  assert.equal(validateTrustedEndpoint('https://evil.example/token', {
    serviceUrl: SERVICE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
  }).code, 'UNTRUSTED_ORIGIN')
})

test('server endpoints accept root-relative URLs resolved to the service origin', () => {
  const resolved = validateTrustedEndpoint('/custom/oauth/token', {
    serviceUrl: SERVICE_URL,
    allowRootRelative: true,
  })
  assert.equal(resolved.ok, true)
  assert.equal(resolved.url.href, 'https://custom.example.com/custom/oauth/token')
  assert.equal(validateTrustedEndpoint('/custom/oauth/token', {
    serviceUrl: SERVICE_URL,
  }).code, 'URL_INVALID')
  assert.equal(validateTrustedEndpoint('//evil.example/custom/oauth/token', {
    serviceUrl: SERVICE_URL,
    allowRootRelative: true,
  }).code, 'URL_INVALID')
  assert.equal(validateTrustedEndpoint('/custom/oauth/token', {
    serviceUrl: '',
    allowRootRelative: true,
  }).code, 'UNTRUSTED_ORIGIN')
})

test('server image URLs resolve root-relative paths and reject untrusted origins', () => {
  const relative = validateServerImageUrl('/assets/logo.png', { serviceUrl: SERVICE_URL, field: 'branding.logo.light' })
  assert.equal(relative.ok, true)
  assert.equal(relative.value, 'https://custom.example.com/assets/logo.png')
  const trusted = validateServerImageUrl(`${TRUSTED_ORIGIN}/logo.png`, {
    serviceUrl: SERVICE_URL,
    trustedOrigins: [TRUSTED_ORIGIN],
  })
  assert.equal(trusted.ok, true)
  assert.equal(validateServerImageUrl('https://evil.example/logo.png', {
    serviceUrl: SERVICE_URL,
    trustedOrigins: [],
  }).code, 'UNTRUSTED_ORIGIN')
})
