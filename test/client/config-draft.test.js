import test from 'node:test'
import assert from 'node:assert/strict'

import { validateBootstrap } from '../../src/shared/bootstrap.js'
import { draftsFromSnapshot, initialMode } from '../../src/client/config-draft.js'
import { baseBootstrap, SERVICE_URL } from '../helpers/fixtures.js'

function serverSnapshot() {
  const validated = validateBootstrap(baseBootstrap(), { serviceUrl: SERVICE_URL })
  assert.equal(validated.ok, true)
  return {
    config: { serviceUrl: SERVICE_URL, trustedOrigins: [], manual: {} },
    effective: { source: 'server', configured: true, config: validated.config },
  }
}

test('manual draft echoes the effective server configuration as an unsaved starting point', () => {
  const snapshot = serverSnapshot()
  const draft = draftsFromSnapshot(snapshot)
  assert.equal(draft.server.serviceUrl, SERVICE_URL)
  assert.equal(draft.manual.branding.name.default, '星桥智能助手')
  assert.equal(draft.manual.branding.pageTitle.default, '星桥')
  assert.equal(draft.manual.branding.logo.light, 'https://custom.example.com/assets/logo-light.png')
  assert.equal(draft.manual.branding.logo.dark, 'https://custom.example.com/assets/logo-dark.png')
  assert.equal(draft.manual.branding.favicon.light, 'https://custom.example.com/assets/favicon.png')
  assert.equal(draft.manual.ui.accountEntry, 'custom')
  assert.equal(draft.manual.sync.intervalSeconds, 300)
  assert.equal(draft.manual.auth.clientId, 'dsh-customizer-public')
  assert.equal(draft.manual.auth.tokenUrl, 'https://custom.example.com/custom/oauth/token')
  assert.equal(draft.manual.api.entitlementsUrl, 'https://custom.example.com/custom/entitlements')
})

test('manual mode and unconfigured server mode use the saved manual fields', () => {
  const manual = {
    config: {
      serviceUrl: '',
      trustedOrigins: [],
      manual: { branding: { name: { default: '本地品牌' } } },
    },
    effective: { source: 'manual', configured: true },
  }
  assert.equal(draftsFromSnapshot(manual).manual.branding.name.default, '本地品牌')
  assert.equal(initialMode(manual), 'manual')

  const failedServer = {
    config: {
      serviceUrl: SERVICE_URL,
      trustedOrigins: [],
      manual: { branding: { name: { default: '保留的手动草稿' } } },
    },
    effective: { source: 'server', configured: false, config: null },
  }
  const draft = draftsFromSnapshot(failedServer)
  assert.equal(draft.manual.branding.name.default, '保留的手动草稿')
  assert.equal(initialMode(failedServer), 'server')
})
