import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildBrandingSnapshot,
  emptyBrandingSnapshot,
  usableImageRef,
} from '../../src/shared/branding.js'

const ASSET_ID = 'a'.repeat(64)

function configuredState(overrides = {}) {
  return {
    ok: true,
    effective: {
      source: 'manual',
      configured: true,
      config: {
        branding: {
          name: {
            default: '星桥 CRM',
            translations: { en: 'Xingqiao CRM' },
          },
          heroHeadline: {
            default: '欢迎使用星桥 CRM',
            translations: { en: 'Welcome to Xingqiao CRM' },
          },
          logo: {
            light: `asset:${ASSET_ID}`,
            dark: 'https://cdn.example.com/logo-dark.png',
          },
        },
        ui: { accountEntry: 'dsh', showDshAccountSettings: true },
        ...overrides,
      },
    },
  }
}

test('branding snapshot resolves localized names and logo variants from the effective config', () => {
  const state = configuredState()
  const zh = buildBrandingSnapshot(state, 'zh-CN', { ready: true })
  assert.equal(zh.ready, true)
  assert.equal(zh.configured, true)
  assert.equal(zh.name, '星桥 CRM')
  assert.equal(zh.initial, '星')
  assert.equal(zh.heroHeadline, '欢迎使用星桥 CRM')
  assert.equal(zh.logo.light, `asset:${ASSET_ID}`)
  assert.equal(zh.logo.dark, 'https://cdn.example.com/logo-dark.png')
  assert.equal(zh.ui.accountEntry, 'dsh')
  assert.equal(zh.ui.showDshAccountSettings, true)

  const en = buildBrandingSnapshot(state, 'en-GB', { ready: true })
  assert.equal(en.name, 'Xingqiao CRM')
  assert.equal(en.initial, 'X')
  assert.equal(en.heroHeadline, 'Welcome to Xingqiao CRM')

  const fallback = buildBrandingSnapshot(state, 'fr', { ready: true })
  assert.equal(fallback.name, '星桥 CRM')
  assert.equal(fallback.heroHeadline, '欢迎使用星桥 CRM')
})

test('missing or inactive config never overrides the official DSH brand', () => {
  const empty = emptyBrandingSnapshot('en', { ready: true, error: new Error('offline') })
  assert.equal(empty.ready, true)
  assert.equal(empty.configured, false)
  assert.equal(empty.name, '')
  assert.equal(empty.initial, '')
  assert.equal(empty.heroHeadline, '')
  assert.deepEqual(empty.logo, { light: '', dark: '' })
  assert.equal(empty.ui.accountEntry, 'dsh')
  assert.equal(empty.ui.showDshAccountSettings, true)
  assert.ok(empty.error)

  const notEffective = buildBrandingSnapshot({ effective: { source: 'server', configured: false, config: null } }, 'zh', { ready: true })
  assert.equal(notEffective.configured, false)
  assert.equal(notEffective.name, '')
})

test('only managed asset refs and validated image URLs reach the main UI', () => {
  assert.equal(usableImageRef(`asset:${ASSET_ID}`), `asset:${ASSET_ID}`)
  assert.equal(usableImageRef('https://cdn.example.com/logo.png?v=2'), 'https://cdn.example.com/logo.png?v=2')
  assert.equal(usableImageRef('http://127.0.0.1:3100/logo.png'), 'http://127.0.0.1:3100/logo.png')
  assert.equal(usableImageRef('http://example.com/logo.png'), '')
  assert.equal(usableImageRef('javascript:alert(1)'), '')
  assert.equal(usableImageRef('https://user:pass@example.com/logo.png'), '')
  assert.equal(usableImageRef('asset:not-a-hash'), '')
  assert.equal(usableImageRef(''), '')
  assert.equal(usableImageRef(null), '')

  const state = configuredState({
    branding: {
      name: { default: 'Acme' },
      logo: { light: 'javascript:alert(1)', dark: 'http://example.com/logo.png' },
    },
    ui: { accountEntry: 'invalid', showDshAccountSettings: false },
  })
  const snapshot = buildBrandingSnapshot(state, 'en', { ready: true })
  assert.deepEqual(snapshot.logo, { light: '', dark: '' })
  assert.equal(snapshot.ui.accountEntry, 'dsh')
  assert.equal(snapshot.ui.showDshAccountSettings, false)
  assert.equal(snapshot.initial, 'A')
})
