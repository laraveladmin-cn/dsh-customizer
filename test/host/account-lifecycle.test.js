import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CALLBACK_HOST,
  CALLBACK_ORIGIN,
  createAccountHarness,
} from '../helpers/account-harness.js'
import {
  FakeCredentials,
  makeRequest,
  makeResponse,
} from '../helpers/account-fakes.js'

function oauthRecordFor(server, overrides = {}) {
  const now = Date.now()
  return {
    version: 1,
    environmentKey: 'env:test',
    sessionId: 'restore-session',
    endpoints: {
      tokenUrl: `${server.url}/token`,
      sessionRevokeUrl: `${server.url}/session`,
      revocationUrl: `${server.url}/revoke`,
      clientId: 'client-1',
    },
    accessToken: 'restore-access',
    refreshToken: 'restore-refresh',
    accessExpiresAt: now + 3600_000,
    refreshExpiresAt: now + 7200_000,
    scope: 'customizer:sync',
    account: { id: 'u_1001', displayName: '王小明' },
    mcpRefs: [],
    createdAt: new Date(now).toISOString(),
    ...overrides,
  }
}

async function invokeHeld(listener, url) {
  const res = makeResponse()
  let nextCalled = false
  await listener(
    makeRequest({ url, headers: { host: CALLBACK_HOST } }),
    res,
    async () => { nextCalled = true },
  )
  return { res, nextCalled }
}

test('cancel terminates a pending attempt and late callbacks are rejected', async () => {
  const h = await createAccountHarness()
  try {
    const authorizationUrl = await h.account.start({ acceptLanguage: 'zh-CN' })
    const state = new URL(authorizationUrl).searchParams.get('state')
    assert.equal((await h.account.getState()).phase, 'authorizing')
    const held = [...h.web.listeners][0]
    const cancelled = await h.account.cancel()
    assert.equal(cancelled.phase, 'signed-out')
    assert.equal(cancelled.account, null)
    assert.equal(h.web.listeners.size, 0)
    const late = await invokeHeld(held, `/dsh-customizer/oauth/callback?code=late-code&state=${state}`)
    assert.equal(late.res.status, 410)
    assert.equal(h.state.tokenRequests.length, 0)
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal((await h.account.getState()).phase, 'signed-out')
  } finally {
    await h.close()
  }
})

test('a new attempt invalidates the old callback listener and attempt generation', async () => {
  const h = await createAccountHarness()
  try {
    const firstUrl = await h.account.start()
    const firstState = new URL(firstUrl).searchParams.get('state')
    const firstListener = [...h.web.listeners][0]
    const secondUrl = await h.account.start()
    const secondState = new URL(secondUrl).searchParams.get('state')
    assert.notEqual(firstState, secondState)
    assert.equal(h.web.listeners.size, 1)
    assert.notEqual([...h.web.listeners][0], firstListener)

    const stale = await invokeHeld(
      firstListener,
      `/dsh-customizer/oauth/callback?code=old-code&state=${firstState}`,
    )
    assert.equal(stale.res.status, 410)
    assert.equal(h.state.tokenRequests.length, 0)

    const fresh = await h.web.emit(makeRequest({
      url: `/dsh-customizer/oauth/callback?code=new-code&state=${secondState}`,
      headers: { host: CALLBACK_HOST },
    }))
    assert.equal(fresh.status, 200)
    await h.account.sync()
    const authRequests = h.state.tokenRequests.filter((entry) => entry.grantType === 'authorization_code')
    assert.equal(authRequests.length, 1)
    assert.equal(authRequests[0].form.get('code'), 'new-code')
    const state = await h.account.getState()
    assert.equal(state.phase, 'authorized')
    assert.equal(state.sync.revision, 1)
  } finally {
    await h.close()
  }
})

test('authorization attempt times out and cannot be revived by a late callback', async () => {
  const h = await createAccountHarness({ attemptTimeoutMs: 25 })
  try {
    const authorizationUrl = await h.account.start()
    const state = new URL(authorizationUrl).searchParams.get('state')
    const held = [...h.web.listeners][0]
    await new Promise((resolve) => setTimeout(resolve, 80))
    const timedOut = await h.account.getState()
    assert.equal(timedOut.phase, 'error')
    assert.equal(timedOut.sync.status, 'error')
    assert.equal(timedOut.sync.errorCode, 'AUTH_TIMEOUT')
    assert.equal(h.web.listeners.size, 0)
    const late = await invokeHeld(held, `/dsh-customizer/oauth/callback?code=late&state=${state}`)
    assert.equal(late.res.status, 410)
    assert.equal(h.state.tokenRequests.length, 0)

    // A fresh attempt clears the prior login error and can be cancelled back to signed-out.
    await h.account.start()
    assert.equal((await h.account.getState()).phase, 'authorizing')
    const cancelled = await h.account.cancel()
    assert.equal(cancelled.phase, 'signed-out')
    assert.equal(cancelled.sync.errorCode, null)
  } finally {
    await h.close()
  }
})

test('start reports missing configuration and non-loopback callback origins', async () => {
  const h = await createAccountHarness()
  try {
    const realConfig = { ...h.runtimeConfig }
    h.setConfigResult({ ok: false, code: 'AUTH_CONFIG_MISSING' })
    await assert.rejects(
      () => h.account.start(),
      (error) => error.name === 'AccountError' && error.code === 'AUTH_CONFIG_MISSING' && error.status === 400,
    )
    h.setConfigResult({ ...realConfig, tokenUrl: '' })
    await assert.rejects(
      () => h.account.start(),
      (error) => error.name === 'AccountError' && error.code === 'AUTH_CONFIG_MISSING',
    )
    h.setConfigResult(realConfig)
    assert.equal((await h.account.start()).startsWith(h.server.url), true)
    await h.account.cancel()
  } finally {
    await h.close()
  }

  const remote = await createAccountHarness({ callbackOrigin: 'https://custom.example.com' })
  try {
    await assert.rejects(
      () => remote.account.start(),
      (error) => error.name === 'AccountError' && error.code === 'CALLBACK_ORIGIN_INVALID',
    )
    assert.equal((await remote.account.getState()).phase, 'signed-out')
  } finally {
    await remote.close()
  }
})

test('starting while authorized keeps the account; cancelling a reauth attempt returns to authorized', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    const before = await h.account.getState()
    const url = await h.account.start()
    assert.ok(new URL(url))
    const during = await h.account.getState()
    assert.equal(during.phase, 'authorizing')
    assert.deepEqual(during.account, before.account)
    assert.equal(during.sync.revision, 1)
    assert.equal(during.model.available, true)
    const after = await h.account.cancel()
    assert.equal(after.phase, 'authorized')
    assert.deepEqual(after.account, before.account)
    assert.equal(after.model.available, true)
    assert.equal(h.state.tokenRequests.filter((entry) => entry.grantType === 'authorization_code').length, 1)
    const synced = await h.account.sync()
    assert.equal(synced.sync.status, 'idle')
  } finally {
    await h.close()
  }
})

test('stored credentials restore an authorized session and sync capabilities on startup', async () => {
  const h = await createAccountHarness()
  try {
    h.state.lastAccessToken = 'restore-access'
    h.state.lastRefreshToken = 'restore-refresh'
    h.credentials.records.set('dsh-customizer/oauth', {
      kind: 'grant',
      payload: oauthRecordFor(h.server),
    })
    const initial = await h.account.getState()
    assert.equal(initial.phase, 'authorized')
    assert.deepEqual(initial.account, { id: 'u_1001', displayName: '王小明' })
    const synced = await h.account.sync()
    assert.equal(synced.sync.status, 'idle')
    assert.equal(synced.sync.revision, 1)
    assert.equal(synced.model.available, true)
    assert.deepEqual(synced.mcpServers, [{ id: 'system-tools', status: 'connected' }])
    assert.deepEqual(synced.skills, [{ name: 'customer-follow-up', version: '1.2.0' }])
    assert.deepEqual(h.llm.providers(), ['dsh-customizer-customer-system'])
    assert.equal(h.mcpManager.registrations.size, 1)
    assert.ok(h.skills.provider('dsh-customizer'))
  } finally {
    await h.close()
  }
})

test('startup retries credential reads while the credentials service is still mounting', async () => {
  const credentials = new FakeCredentials()
  let available = false
  const h = await createAccountHarness({
    credentials,
    getCredentials: () => (available ? credentials : undefined),
  })
  try {
    h.state.lastAccessToken = 'restore-access'
    h.state.lastRefreshToken = 'restore-refresh'
    h.credentials.records.set('dsh-customizer/oauth', {
      kind: 'grant',
      payload: oauthRecordFor(h.server),
    })
    const initial = await h.account.getState()
    assert.equal(initial.phase, 'signed-out')
    assert.ok(h.credentials.records.has('dsh-customizer/oauth'))

    available = true
    const restored = await h.account.getState()
    assert.equal(restored.phase, 'authorized')
    assert.deepEqual(restored.account, { id: 'u_1001', displayName: '王小明' })
    const synced = await h.account.sync()
    assert.equal(synced.sync.status, 'idle')
    assert.equal(synced.model.available, true)
    assert.equal(h.state.entitlementRequests.length >= 1, true)
    assert.equal(h.llm.providers().length, 1)
    assert.ok(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'))
  } finally {
    await h.close()
  }
})

test('environment switch revokes and clears local credentials', async () => {
  const h = await createAccountHarness()
  try {
    h.credentials.records.set('dsh-customizer/oauth', {
      kind: 'grant',
      payload: oauthRecordFor(h.server, { environmentKey: 'env:old' }),
    })
    h.credentials.records.set('dsh-customizer/model', {
      kind: 'grant',
      payload: { version: 1, token: 'old-model-token' },
    })
    h.credentials.refs.set('DSH_CUSTOMIZER_MCP_OLD', 'old-mcp-token')
    h.credentials.records.get('dsh-customizer/oauth').payload.mcpRefs = ['DSH_CUSTOMIZER_MCP_OLD']
    const state = await h.account.getState()
    assert.equal(state.phase, 'signed-out')
    assert.equal(state.account, null)
    assert.equal(state.sync.revision, null)
    assert.equal(h.state.sessionRequests.length, 1)
    assert.equal(h.state.sessionRequests[0].headers.authorization, 'Bearer restore-access')
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_OLD'), undefined)
  } finally {
    await h.close()
  }
})

test('plugin shutdown keeps the OAuth grant so the next launch restores the login', async () => {
  const disposing = await createAccountHarness()
  try {
    await disposing.login()
    const storedAccessToken = disposing.state.lastAccessToken
    const storedRefreshToken = disposing.state.lastRefreshToken
    assert.equal(disposing.state.sessionRequests.length, 0)
    await disposing.account.dispose()
    assert.equal(disposing.state.sessionRequests.length, 0)
    const persisted = disposing.credentials.getRecord('dsh-customizer/oauth')
    assert.equal(persisted?.kind, 'grant')
    assert.equal(persisted.payload.accessToken, storedAccessToken)
    assert.equal(persisted.payload.refreshToken, storedRefreshToken)
    assert.equal(disposing.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.equal(disposing.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), undefined)
    assert.deepEqual(disposing.llm.providers(), [])
    assert.equal(disposing.mcpManager.registrations.size, 0)
    assert.equal(disposing.skills.provider('dsh-customizer'), undefined)
    assert.deepEqual(disposing.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
    assert.equal((await disposing.account.getState()).phase, 'signed-out')

    // A new Host instance sharing the credential store is the next DSH launch.
    const restarted = await createAccountHarness({ credentials: disposing.credentials })
    try {
      restarted.state.lastAccessToken = storedAccessToken
      restarted.state.lastRefreshToken = storedRefreshToken
      const restored = await restarted.account.getState()
      assert.equal(restored.phase, 'authorized')
      assert.deepEqual(restored.account, { id: 'u_1001', displayName: '王小明' })
      const synced = await restarted.account.sync()
      assert.equal(synced.sync.status, 'idle')
      assert.equal(synced.model.available, true)
      assert.equal(restarted.state.sessionRequests.length, 0)
      assert.equal(restarted.llm.providers().length, 1)
    } finally {
      await restarted.close()
    }
  } finally {
    await disposing.close()
  }
})

test('periodic sync uses sync.intervalSeconds and honors Retry-After', async () => {
  const handles = []
  const timers = {
    setTimeout(fn, ms) {
      const handle = { fn, ms, cancelled: false }
      handles.push(handle)
      return handle
    },
    clearTimeout(handle) {
      if (handle) handle.cancelled = true
    },
  }
  const h = await createAccountHarness({ timers })
  try {
    h.setConfigResult({ ...h.runtimeConfig, intervalSeconds: 60 })
    await h.login()
    const activeAfterLogin = handles.filter((handle) => !handle.cancelled)
    assert.ok(activeAfterLogin.some((handle) => handle.ms === 60_000))

    h.state.entitlementStatusCode = 429
    h.state.entitlementErrorCode = 'RATE_LIMITED'
    h.state.retryAfterSeconds = 7
    const limited = await h.account.sync()
    assert.equal(limited.sync.status, 'error')
    assert.equal(limited.sync.errorCode, 'RATE_LIMITED')
    const activeAfterLimit = handles.filter((handle) => !handle.cancelled)
    assert.ok(activeAfterLimit.some((handle) => handle.ms === 7_000))

    await h.account.logout()
    assert.equal(handles.filter((handle) => !handle.cancelled).length, 0)
  } finally {
    await h.close()
  }
})
