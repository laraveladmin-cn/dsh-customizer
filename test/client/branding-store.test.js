import test from 'node:test'
import assert from 'node:assert/strict'

import { createBrandingStore } from '../../src/client/branding-store.js'

function state(name, source = 'manual') {
  return {
    ok: true,
    effective: {
      source,
      configured: true,
      config: {
        branding: {
          name: { default: name, translations: { en: 'Xingqiao' } },
          heroHeadline: { default: '欢迎使用', translations: { en: 'Welcome' } },
          logo: {},
        },
        ui: { accountEntry: 'dsh' },
      },
    },
  }
}

function localeSource(initial = 'zh') {
  let locale = initial
  const listeners = new Set()
  return {
    getLocale: () => locale,
    subscribeLocale: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      locale = next
      for (const listener of [...listeners]) listener()
    },
  }
}

async function until(predicate) {
  for (let i = 0; i < 80; i += 1) {
    if (predicate()) return
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.fail('condition not reached')
}

test('branding store loads state, follows locale changes, and reacts to save notifications', async () => {
  const locales = localeSource('zh')
  const target = new EventTarget()
  let current = state('星桥')
  let calls = 0
  const store = createBrandingStore({
    loadState: async () => {
      calls += 1
      return current
    },
    getLocale: locales.getLocale,
    subscribeLocale: locales.subscribeLocale,
    target,
    eventName: 'test:changed',
  })

  assert.equal(store.getSnapshot().ready, false)
  assert.equal(store.getSnapshot().configured, false)
  const first = store.getSnapshot()
  assert.equal(store.getSnapshot(), first)

  await store.start()
  assert.equal(calls, 1)
  assert.equal(store.getSnapshot().ready, true)
  assert.equal(store.getSnapshot().configured, true)
  assert.equal(store.getSnapshot().name, '星桥')
  assert.equal(store.getSnapshot().heroHeadline, '欢迎使用')
  assert.equal(store.getSnapshot().source, 'manual')

  locales.set('en-US')
  assert.equal(calls, 1)
  assert.equal(store.getSnapshot().name, 'Xingqiao')
  assert.equal(store.getSnapshot().heroHeadline, 'Welcome')
  assert.equal(store.getSnapshot().locale, 'en-US')

  current = { ok: true, effective: { source: 'manual', configured: false, config: null } }
  target.dispatchEvent(new Event('test:changed'))
  await until(() => calls === 2 && store.getSnapshot().configured === false)
  assert.equal(store.getSnapshot().name, '')

  store.dispose()
  target.dispatchEvent(new Event('test:changed'))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(calls, 2)
})

test('branding store keeps the last active brand when a refresh fails', async () => {
  const target = new EventTarget()
  let fail = false
  const store = createBrandingStore({
    loadState: async () => {
      if (fail) throw new Error('offline')
      return state('星桥')
    },
    getLocale: () => 'zh',
    target,
    eventName: 'test:changed',
  })
  await store.start()
  assert.equal(store.getSnapshot().configured, true)

  fail = true
  await store.refresh()
  assert.equal(store.getSnapshot().configured, true)
  assert.equal(store.getSnapshot().name, '星桥')
  assert.ok(store.getSnapshot().error)

  const offline = createBrandingStore({
    loadState: async () => { throw new Error('offline') },
    getLocale: () => 'zh',
    target: new EventTarget(),
  })
  await offline.start()
  assert.equal(offline.getSnapshot().ready, true)
  assert.equal(offline.getSnapshot().configured, false)
  assert.ok(offline.getSnapshot().error)
})

test('a slow, outdated state response cannot replace a newer branding state', async () => {
  let resolveFirst
  let resolveSecond
  let calls = 0
  const store = createBrandingStore({
    loadState: () => new Promise((resolve) => {
      calls += 1
      if (calls === 1) resolveFirst = resolve
      else resolveSecond = resolve
    }),
    getLocale: () => 'zh',
    target: new EventTarget(),
  })
  const first = store.start()
  const second = store.refresh()
  resolveSecond(state('New Brand'))
  await second
  resolveFirst(state('Old Brand'))
  await first
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(store.getSnapshot().name, 'New Brand')
})

test('a missing plugin state route clears stale branding so DSH UI is restored', async () => {
  const store = createBrandingStore({
    loadState: async () => {
      const error = new Error('HTTP_404')
      error.status = 404
      error.code = 'HTTP_404'
      throw error
    },
    getLocale: () => 'zh',
    target: new EventTarget(),
  })
  await store.start()
  assert.equal(store.getSnapshot().ready, true)
  assert.equal(store.getSnapshot().configured, false)
  assert.equal(store.getSnapshot().ui.accountEntry, 'dsh')
  assert.equal(store.getSnapshot().error, null)
})

test('branding store retries a missing route and restores the applied brand after re-enable', async () => {
  let missing = true
  const retries = []
  const store = createBrandingStore({
    loadState: async () => {
      if (missing) {
        const error = new Error('HTTP_404')
        error.status = 404
        error.code = 'HTTP_404'
        throw error
      }
      return state('星桥')
    },
    getLocale: () => 'zh',
    target: new EventTarget(),
    retryMs: 1,
    setTimeoutImpl: (callback) => {
      retries.push(callback)
      return { unref() {} }
    },
    clearTimeoutImpl: () => {},
  })
  await store.start()
  assert.equal(store.getSnapshot().configured, false)
  assert.equal(retries.length, 1)

  missing = false
  retries[0]()
  await until(() => store.getSnapshot().configured === true)
  assert.equal(store.getSnapshot().name, '星桥')
  store.dispose()
})
