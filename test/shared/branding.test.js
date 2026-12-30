import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildBrandingSnapshot,
  emptyBrandingSnapshot,
  isCustomAccountEntry,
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
            default: '星桥',
            translations: { en: 'Xingqiao' },
          },
          pageTitle: {
            default: '星桥工作台',
            translations: { en: 'Xingqiao Workspace' },
          },
          heroHeadline: {
            default: '欢迎使用星桥',
            translations: { en: 'Welcome to Xingqiao' },
          },
          loginCopy: {
            heading: {
              default: '登录星桥',
              translations: { en: 'Sign in to Xingqiao' },
            },
            description: {
              default: '使用您的定制系统账号继续',
              translations: { en: 'Continue with your custom system account' },
            },
            buttonLabel: {
              default: '使用定制系统账号登录',
              translations: { en: 'Sign in with custom system account' },
            },
          },
          logo: {
            light: `asset:${ASSET_ID}`,
            dark: 'https://cdn.example.com/logo-dark.png',
          },
          favicon: {
            light: `asset:${ASSET_ID}`,
            dark: 'https://cdn.example.com/favicon-dark.svg',
          },
        },
        ui: { accountEntry: 'dsh' },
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
  assert.equal(zh.name, '星桥')
  assert.equal(zh.pageTitle, '星桥工作台')
  assert.equal(zh.initial, '星')
  assert.equal(zh.heroHeadline, '欢迎使用星桥')
  assert.equal(zh.loginCopy.heading, '登录星桥')
  assert.equal(zh.loginCopy.description, '使用您的定制系统账号继续')
  assert.equal(zh.loginCopy.buttonLabel, '使用定制系统账号登录')
  assert.equal(zh.logo.light, `asset:${ASSET_ID}`)
  assert.equal(zh.logo.dark, 'https://cdn.example.com/logo-dark.png')
  assert.equal(zh.favicon.light, `asset:${ASSET_ID}`)
  assert.equal(zh.favicon.dark, 'https://cdn.example.com/favicon-dark.svg')
  assert.equal(zh.ui.accountEntry, 'dsh')

  const en = buildBrandingSnapshot(state, 'en-GB', { ready: true })
  assert.equal(en.name, 'Xingqiao')
  assert.equal(en.pageTitle, 'Xingqiao Workspace')
  assert.equal(en.initial, 'X')
  assert.equal(en.heroHeadline, 'Welcome to Xingqiao')
  assert.equal(en.loginCopy.heading, 'Sign in to Xingqiao')
  assert.equal(en.loginCopy.description, 'Continue with your custom system account')
  assert.equal(en.loginCopy.buttonLabel, 'Sign in with custom system account')

  const fallback = buildBrandingSnapshot(state, 'fr', { ready: true })
  assert.equal(fallback.name, '星桥')
  assert.equal(fallback.heroHeadline, '欢迎使用星桥')
  assert.equal(fallback.loginCopy.description, '使用您的定制系统账号继续')
})

test('missing or inactive config never overrides the official DSH brand', () => {
  const empty = emptyBrandingSnapshot('en', { ready: true, error: new Error('offline') })
  assert.equal(empty.ready, true)
  assert.equal(empty.configured, false)
  assert.equal(empty.name, '')
  assert.equal(empty.pageTitle, '')
  assert.equal(empty.initial, '')
  assert.equal(empty.heroHeadline, '')
  assert.deepEqual(empty.loginCopy, {})
  assert.deepEqual(empty.logo, { light: '', dark: '' })
  assert.deepEqual(empty.favicon, { light: '', dark: '' })
  assert.equal(empty.ui.accountEntry, 'dsh')
  assert.deepEqual(Object.keys(empty.ui), ['accountEntry'])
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
    ui: { accountEntry: 'invalid' },
  })
  const snapshot = buildBrandingSnapshot(state, 'en', { ready: true })
  assert.deepEqual(snapshot.logo, { light: '', dark: '' })
  assert.equal(snapshot.ui.accountEntry, 'dsh')
  assert.equal(snapshot.initial, 'A')
  assert.equal(snapshot.pageTitle, 'Acme')
  assert.equal(isCustomAccountEntry({ accountEntry: 'custom' }), true)
  assert.equal(isCustomAccountEntry({ accountEntry: 'dsh' }), false)
  assert.equal(isCustomAccountEntry(undefined), false)
})
