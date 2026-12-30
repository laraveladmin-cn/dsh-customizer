import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CONFIG_PAGE_STORAGE_KEY,
  clearConfigPageState,
  readConfigPageState,
  writeConfigPageState,
} from '../../src/client/config-page-state.js'
import { baseBootstrap } from '../helpers/fixtures.js'

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => { values.set(key, String(value)) },
    removeItem: (key) => { values.delete(key) },
  }
}

test('config page draft round-trips server inputs, manual draft, mode and pending preview', () => {
  const storage = memoryStorage()
  const preview = { config: { ...baseBootstrap(), revision: 12 }, fetchedAt: '2026-12-30T06:00:00.000Z' }
  assert.equal(writeConfigPageState({
    mode: 'manual',
    server: {
      serviceUrl: 'https://custom.example.com/bootstrap',
      trustedOrigins: 'https://auth.partner.example',
    },
    manual: { branding: { name: { default: '星桥' } } },
    preview,
  }, storage), true)
  assert.ok(storage.getItem(CONFIG_PAGE_STORAGE_KEY))

  const restored = readConfigPageState(storage)
  assert.equal(restored.mode, 'manual')
  assert.deepEqual(restored.server, {
    serviceUrl: 'https://custom.example.com/bootstrap',
    trustedOrigins: 'https://auth.partner.example',
  })
  assert.equal(restored.manual.branding.name.default, '星桥')
  assert.equal(restored.preview.config.revision, 12)
  assert.equal(restored.preview.fetchedAt, '2026-12-30T06:00:00.000Z')
})

test('invalid or partial persisted state is ignored instead of breaking the page', () => {
  const storage = memoryStorage()
  assert.equal(readConfigPageState(storage), null)
  storage.setItem(CONFIG_PAGE_STORAGE_KEY, 'not json')
  assert.equal(readConfigPageState(storage), null)
  storage.setItem(CONFIG_PAGE_STORAGE_KEY, JSON.stringify({ version: 99, mode: 'server' }))
  assert.equal(readConfigPageState(storage), null)
  storage.setItem(CONFIG_PAGE_STORAGE_KEY, JSON.stringify({ version: 1, mode: 'other' }))
  assert.equal(readConfigPageState(storage), null)
  storage.setItem(CONFIG_PAGE_STORAGE_KEY, JSON.stringify({ version: 1, mode: 'server' }))
  assert.equal(readConfigPageState(storage), null)

  storage.setItem(CONFIG_PAGE_STORAGE_KEY, JSON.stringify({
    version: 2,
    mode: 'server',
    server: { serviceUrl: 42 },
    manual: { branding: { name: { default: 'Recovered' } } },
    preview: { config: 'bad' },
  }))
  const restored = readConfigPageState(storage)
  assert.deepEqual(restored.server, { serviceUrl: '', trustedOrigins: '' })
  assert.equal(restored.manual.branding.name.default, 'Recovered')
  assert.equal(restored.preview, null)
})

test('unavailable storage never throws during read, write, or clear', () => {
  const broken = {
    getItem() { throw new Error('denied') },
    setItem() { throw new Error('quota') },
    removeItem() { throw new Error('denied') },
  }
  assert.equal(readConfigPageState(broken), null)
  assert.equal(writeConfigPageState({ mode: 'server', server: {}, manual: {} }, broken), false)
  assert.doesNotThrow(() => clearConfigPageState(broken))
  clearConfigPageState(memoryStorage())
})
