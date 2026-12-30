import test from 'node:test'
import assert from 'node:assert/strict'

import {
  cancelAccount,
  getAccountState,
  logoutAccount,
  startAccount,
  syncAccount,
} from '../../src/client/api.js'

test('account API uses Host-owned non-sensitive routes', async () => {
  const calls = []
  const previousFetch = globalThis.fetch
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body, headers: init.headers || {} })
    return new Response(JSON.stringify({ ok: true, state: { phase: 'signed-out' } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }
  try {
    await getAccountState()
    await startAccount('zh-CN')
    await cancelAccount()
    await logoutAccount()
    await syncAccount()
  } finally {
    globalThis.fetch = previousFetch
  }

  assert.deepEqual(calls.map(({ url, method }) => [url.split('?', 1)[0], method]), [
    ['/dsh-customizer/api/account/state', 'GET'],
    ['/dsh-customizer/api/account/start', 'POST'],
    ['/dsh-customizer/api/account/cancel', 'POST'],
    ['/dsh-customizer/api/account/logout', 'POST'],
    ['/dsh-customizer/api/account/sync', 'POST'],
  ])
  assert.ok(calls.every((call) => call.body === undefined))
  assert.equal(calls[1].headers['accept-language'], 'zh-CN')
  assert.equal(calls[0].headers['accept-language'], undefined)
})

test('account API does not leak Host error codes into translated text', async () => {
  const previousFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: false,
    error: { code: 'ACCOUNT_OPERATION_FAILED' },
  }), {
    status: 500,
    headers: { 'content-type': 'application/json' },
  })
  try {
    await assert.rejects(() => syncAccount(), (error) => {
      assert.equal(error.code, 'ACCOUNT_OPERATION_FAILED')
      assert.equal(error.status, 500)
      return true
    })
  } finally {
    globalThis.fetch = previousFetch
  }
})
