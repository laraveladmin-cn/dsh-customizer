import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createAccountPresenceStore,
  isAccountAuthorized,
  shouldShowCustomAccountOnboarding,
} from '../../src/client/account/presence.js'

async function until(predicate) {
  for (let i = 0; i < 80; i += 1) {
    if (predicate()) return
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.fail('condition not reached')
}

test('only an authorized plugin account counts as signed in', () => {
  assert.equal(isAccountAuthorized({ state: { phase: 'authorized' } }), true)
  assert.equal(isAccountAuthorized({ phase: 'authorized' }), true)
  for (const phase of ['signed-out', 'authorizing', 'error', undefined]) {
    assert.equal(isAccountAuthorized({ state: { phase } }), false)
  }
})

test('custom-account onboarding is shown only for a ready signed-out account', () => {
  assert.equal(shouldShowCustomAccountOnboarding({ ready: true, authorized: false }), true)
  assert.equal(shouldShowCustomAccountOnboarding({ ready: true, authorized: true }), false)
  assert.equal(shouldShowCustomAccountOnboarding({ ready: false, authorized: false }), false)
  assert.equal(shouldShowCustomAccountOnboarding(null), false)
})

test('presence store follows account events and polls only while authorization is pending', async () => {
  const target = new EventTarget()
  const timers = []
  let phase = 'signed-out'
  let calls = 0
  const store = createAccountPresenceStore({
    loadAccount: async () => {
      calls += 1
      return { state: { phase } }
    },
    target,
    eventName: 'test:account',
    setTimer: (callback) => {
      const timer = { callback, cleared: false }
      timers.push(timer)
      return timer
    },
    clearTimer: (timer) => { timer.cleared = true },
  })
  const seen = []
  store.subscribe(() => seen.push(store.getSnapshot()))

  await store.start()
  assert.equal(calls, 1)
  assert.deepEqual(store.getSnapshot(), {
    ready: true,
    authorized: false,
    phase: 'signed-out',
    account: null,
  })
  assert.equal(timers.length, 0)

  phase = 'authorizing'
  target.dispatchEvent(new Event('test:account'))
  await until(() => store.getSnapshot().phase === 'authorizing')
  assert.equal(timers.length, 1)
  assert.equal(store.getSnapshot().authorized, false)

  phase = 'authorized'
  timers[0].callback()
  await until(() => store.getSnapshot().authorized === true)
  assert.equal(timers[0].cleared, true)
  assert.ok(seen.length >= 2)

  store.dispose()
  const before = calls
  target.dispatchEvent(new Event('test:account'))
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(calls, before)
})

test('presence store exposes signed-in account identity for the launcher', async () => {
  const store = createAccountPresenceStore({
    loadAccount: async () => ({
      state: {
        phase: 'authorized',
        account: {
          id: 'u_1',
          displayName: '王小明',
          avatarUrl: 'https://custom.example.com/avatar.png',
        },
      },
    }),
    target: new EventTarget(),
  })
  await store.start()
  assert.equal(store.getSnapshot().authorized, true)
  assert.deepEqual(store.getSnapshot().account, {
    id: 'u_1',
    displayName: '王小明',
    avatarUrl: 'https://custom.example.com/avatar.png',
  })
  store.dispose()
})

test('presence store clears a stale signed-in snapshot when the plugin route is gone', async () => {
  let missing = false
  const store = createAccountPresenceStore({
    loadAccount: async () => {
      if (missing) {
        const error = new Error('HTTP_404')
        error.status = 404
        error.code = 'HTTP_404'
        throw error
      }
      return { state: { phase: 'authorized', account: { id: 'u_1', displayName: '王小明' } } }
    },
    target: new EventTarget(),
  })
  await store.start()
  assert.equal(store.getSnapshot().authorized, true)
  missing = true
  await store.refresh()
  assert.equal(store.getSnapshot().ready, false)
  assert.equal(store.getSnapshot().authorized, false)
  assert.equal(store.getSnapshot().account, null)
  store.dispose()
})

test('presence store retries automatic startup refresh after a transient route failure', async () => {
  let attempts = 0
  const timers = []
  const store = createAccountPresenceStore({
    loadAccount: async () => {
      attempts += 1
      if (attempts === 1) {
        const error = new Error('HTTP_404')
        error.status = 404
        error.code = 'HTTP_404'
        throw error
      }
      return { state: { phase: 'authorized', account: { id: 'u_1', displayName: '王小明' } } }
    },
    target: new EventTarget(),
    setTimeoutImpl: (callback, ms) => {
      const timer = { callback, ms, cleared: false }
      timers.push(timer)
      return timer
    },
    clearTimeoutImpl: (timer) => { timer.cleared = true },
  })
  await store.start()
  assert.equal(attempts, 1)
  assert.equal(store.getSnapshot().ready, false)
  assert.equal(timers.length, 1)
  assert.equal(timers[0].ms, 4000)
  timers[0].callback()
  await until(() => store.getSnapshot().authorized === true)
  assert.equal(attempts, 2)
  store.dispose()
})
