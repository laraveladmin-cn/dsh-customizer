import test from 'node:test'
import assert from 'node:assert/strict'

import { createRoutes } from '../../src/host/routes.js'
import { startRouteServer } from '../helpers/http-route.js'

const ACCOUNT_STATE = {
  phase: 'authorized',
  account: { id: 'u_1001', displayName: '王小明' },
  sync: { status: 'idle', revision: 3, lastSuccessAt: '2026-12-29T00:00:00.000Z', errorCode: null },
  model: { available: true, provider: 'customer-system', model: 'system-chat' },
  mcpServers: [{ id: 'system-tools', status: 'connected' }],
  skills: [{ name: 'customer-follow-up', version: '1.2.0' }],
}

function dummyService() {
  return {
    async getState() { return { config: {}, effective: { source: 'manual' } } },
    async previewBootstrap() { return {} },
    async applyServer() { return {} },
    async applyManual() { return {} },
    async removeConfig() { return {} },
  }
}

async function setup(account) {
  const routes = createRoutes({
    service: dummyService(),
    account,
    dataDir: '/tmp/dsh-customizer-account-routes',
  })
  const server = await startRouteServer(routes)
  return {
    routes,
    server,
    close: () => server.close(),
  }
}

test('account routes expose only the fixed non-sensitive operations and require auth', async () => {
  const calls = []
  const account = {
    async getState() { calls.push(['state']); return ACCOUNT_STATE },
    async start(input) {
      calls.push(['start', input])
      return 'https://custom.example.com/oauth/authorize?state=abc&code_challenge=def'
    },
    async cancel() { calls.push(['cancel']); return { ...ACCOUNT_STATE, phase: 'authorized' } },
    async logout() { calls.push(['logout']); return { ...ACCOUNT_STATE, phase: 'signed-out', account: null } },
    async sync(input) { calls.push(['sync', input]); return { ...ACCOUNT_STATE, sync: { ...ACCOUNT_STATE.sync, revision: 4 } } },
  }
  const ctx = await setup(account)
  try {
    const paths = [
      ['/dsh-customizer/api/account/state', 'GET'],
      ['/dsh-customizer/api/account/start', 'POST'],
      ['/dsh-customizer/api/account/cancel', 'POST'],
      ['/dsh-customizer/api/account/logout', 'POST'],
      ['/dsh-customizer/api/account/sync', 'POST'],
    ]
    for (const [path, method] of paths) {
      const route = ctx.routes.find((entry) => entry.path === path)
      assert.ok(route, path)
      assert.equal(route.auth, 'required')
      const response = await fetch(`${ctx.server.url}${path}`, {
        method,
        headers: { 'accept-language': 'zh-CN' },
      })
      assert.equal(response.status, 200, path)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      const body = await response.json()
      assert.equal(body.ok, true)
      if (path.endsWith('/state')) assert.deepEqual(body, { ok: true, state: ACCOUNT_STATE })
      if (path.endsWith('/start')) assert.deepEqual(body, {
        ok: true,
        authorizationUrl: 'https://custom.example.com/oauth/authorize?state=abc&code_challenge=def',
      })
      if (path.endsWith('/cancel')) assert.equal(body.state.phase, 'authorized')
      if (path.endsWith('/logout')) assert.equal(body.state.phase, 'signed-out')
      if (path.endsWith('/sync')) assert.equal(body.state.sync.revision, 4)
      const serialized = JSON.stringify(body)
      assert.equal(serialized.includes('access_token'), false)
      assert.equal(serialized.includes('refresh_token'), false)
      assert.equal(serialized.includes('code_verifier'), false)
    }
    assert.deepEqual(calls, [
      ['state'],
      ['start', { acceptLanguage: 'zh-CN' }],
      ['cancel'],
      ['logout'],
      ['sync', { acceptLanguage: 'zh-CN' }],
    ])

    // Wrong methods are rejected with Allow.
    const wrongMethod = await fetch(`${ctx.server.url}/dsh-customizer/api/account/start`)
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.get('allow'), 'POST')

    // Same-origin fence still applies to the account routes.
    const crossSite = await fetch(`${ctx.server.url}/dsh-customizer/api/account/logout`, {
      method: 'POST',
      headers: { 'sec-fetch-site': 'cross-site' },
    })
    assert.equal(crossSite.status, 403)
    assert.deepEqual(await crossSite.json(), { ok: false, error: { code: 'FORBIDDEN' } })
  } finally {
    await ctx.close()
  }
})

test('account route errors map stable codes and missing service is 503', async () => {
  const failing = {
    async getState() { return ACCOUNT_STATE },
    async start() {
      throw Object.assign(new Error('bad origin'), {
        name: 'AccountError',
        code: 'CALLBACK_ORIGIN_INVALID',
        status: 400,
      })
    },
    async cancel() { return ACCOUNT_STATE },
    async logout() { return ACCOUNT_STATE },
    async sync() { return ACCOUNT_STATE },
  }
  const ctx = await setup(failing)
  try {
    const response = await fetch(`${ctx.server.url}/dsh-customizer/api/account/start`, { method: 'POST' })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), {
      ok: false,
      error: { code: 'CALLBACK_ORIGIN_INVALID' },
    })
  } finally {
    await ctx.close()
  }

  const unavailable = await setup(undefined)
  try {
    const response = await fetch(`${unavailable.server.url}/dsh-customizer/api/account/state`)
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
      ok: false,
      error: { code: 'ACCOUNT_UNAVAILABLE' },
    })
  } finally {
    await unavailable.close()
  }
})
