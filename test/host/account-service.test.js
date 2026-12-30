import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CALLBACK_ORIGIN,
  createAccountHarness,
} from '../helpers/account-harness.js'
import { CALLBACK_HOST } from '../helpers/account-harness.js'
import { makeRequest } from '../helpers/account-fakes.js'

const STATE_KEYS = [
  'account',
  'mcpServers',
  'model',
  'phase',
  'skills',
  'sync',
]

test('account login performs PKCE exchange, stores credentials and applies full snapshot', async () => {
  const h = await createAccountHarness()
  try {
    const { authorizationUrl, parsed, oauthState, callback } = await h.login()
    assert.equal(callback.status, 200)
    assert.equal(callback.headers['cache-control'], 'no-store')
    assert.equal(callback.body.includes('auth-code-1'), false)
    assert.equal(callback.body.includes(oauthState), false)

    assert.equal(parsed.origin, h.server.url)
    assert.equal(parsed.pathname, '/authorize')
    assert.equal(parsed.searchParams.get('response_type'), 'code')
    assert.equal(parsed.searchParams.get('client_id'), 'client-1')
    assert.equal(parsed.searchParams.get('redirect_uri'), `${CALLBACK_ORIGIN}/dsh-customizer/oauth/callback`)
    assert.equal(parsed.searchParams.get('state'), oauthState)
    assert.equal(parsed.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(parsed.searchParams.get('code_challenge').length, 43)
    assert.equal(parsed.searchParams.get('scope'), 'customizer:sync customizer:mcp.write')
    assert.equal(parsed.searchParams.get('ui_locales'), 'zh-CN')
    assert.equal(parsed.searchParams.has('client_secret'), false)
    assert.equal(parsed.searchParams.has('code_verifier'), false)
    assert.match(authorizationUrl, /^http:\/\/127\.0\.0\.1:\d+\/authorize\?/)

    const authRequest = h.state.tokenRequests.find((entry) => entry.grantType === 'authorization_code')
    assert.ok(authRequest)
    assert.equal(authRequest.form.get('code'), 'auth-code-1')
    assert.equal(authRequest.form.get('client_id'), 'client-1')
    assert.equal(authRequest.form.get('redirect_uri'), `${CALLBACK_ORIGIN}/dsh-customizer/oauth/callback`)
    assert.equal(authRequest.form.get('code_verifier').length, 43)
    assert.equal(authRequest.form.has('client_secret'), false)
    assert.equal(authRequest.headers['content-type'], 'application/x-www-form-urlencoded')

    const state = await h.account.getState()
    assert.deepEqual(Object.keys(state).sort(), STATE_KEYS)
    assert.equal(state.phase, 'authorized')
    assert.deepEqual(state.account, { id: 'u_1001', displayName: '王小明' })
    assert.equal(state.sync.status, 'idle')
    assert.equal(state.sync.revision, 1)
    assert.equal(state.sync.errorCode, null)
    assert.equal(typeof state.sync.lastSuccessAt, 'string')
    assert.deepEqual(state.model, { available: true, provider: 'customer-system', model: 'system-chat' })
    assert.deepEqual(state.mcpServers, [{ id: 'system-tools', status: 'connected' }])
    assert.deepEqual(state.skills, [{ name: 'customer-follow-up', version: '1.2.0' }])
    const serialized = JSON.stringify(state)
    for (const secret of ['access-1', 'refresh-1', 'model-token-1', 'mcp-token-1', 'auth-code-1']) {
      assert.equal(serialized.includes(secret), false, secret)
    }

    const oauth = h.credentials.getRecordPayload('dsh-customizer/oauth')
    assert.equal(oauth.version, 1)
    assert.equal(oauth.sessionId.length > 0, true)
    assert.equal(oauth.scope, 'customizer:sync')
    assert.equal(oauth.endpoints.clientId, 'client-1')
    const modelRecord = h.credentials.getRecordPayload('dsh-customizer/model')
    assert.equal(modelRecord.token, 'model-token-1')
    assert.equal(modelRecord.sessionId, oauth.sessionId)
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), 'mcp-token-1')

    assert.deepEqual(h.llm.providers(), ['dsh-customizer-customer-system'])
    assert.equal(h.llm.registerCalls.length, 1)
    assert.equal(h.mcpManager.registrations.size, 1)
    assert.equal(
      h.mcpManager.registrations.get('dsh-customizer-system-tools').entry.headers.Authorization,
      'Bearer ${credential:DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS}',
    )
    assert.equal(h.skills.registrationCalls, 1)
    assert.ok(h.skills.provider('dsh-customizer'))
    assert.deepEqual(h.defaults.saves[0], {
      provider: 'dsh-customizer-customer-system',
      model: 'system-chat',
    })
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'dsh-customizer-customer-system',
      model: 'system-chat',
    })
    assert.equal(h.warnings.length, 0)
  } finally {
    await h.close()
  }
})

test('same revision is idempotent and higher revisions rotate tokens and reconcile runtimes', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    const llmRegisters = h.llm.registerCalls.length
    const mcpRegisters = h.mcpManager.registerCalls.length
    const defaultSaves = h.defaults.saves.length
    const invalidationCount = h.skills.invalidations.length
    const entitlementCalls = h.state.entitlementRequests.length

    const same = await h.account.sync()
    assert.equal(same.sync.status, 'idle')
    assert.equal(same.sync.revision, 1)
    assert.equal(h.state.entitlementRequests.length, entitlementCalls + 1)
    assert.equal(h.llm.registerCalls.length, llmRegisters)
    assert.equal(h.mcpManager.registerCalls.length, mcpRegisters)
    assert.equal(h.defaults.saves.length, defaultSaves)
    assert.equal(h.skills.invalidations.length, invalidationCount)

    h.state.revision = 2
    h.state.modelToken = 'model-token-2'
    h.state.mcpToken = 'mcp-token-2'
    h.state.skillVersion = '1.3.0'
    const updated = await h.account.sync()
    assert.equal(updated.sync.status, 'idle')
    assert.equal(updated.sync.revision, 2)
    assert.equal(h.credentials.getRecordPayload('dsh-customizer/model').token, 'model-token-2')
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), 'mcp-token-2')
    assert.equal(h.llm.registerCalls.length, 1)
    assert.equal(h.mcpManager.registerCalls.length, 2)
    assert.equal(h.defaults.saves.length, 1)
    assert.equal(h.skills.invalidations.length, invalidationCount + 1)
    assert.deepEqual(updated.skills, [{ name: 'customer-follow-up', version: '1.3.0' }])
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'dsh-customizer-customer-system',
      model: 'system-chat',
    })

    h.state.revision = 3
    h.state.model = false
    h.state.mcp = false
    h.state.skills = false
    const removed = await h.account.sync()
    assert.equal(removed.sync.revision, 3)
    assert.equal(removed.phase, 'authorized')
    assert.deepEqual(removed.model, { available: false, provider: null, model: null })
    assert.deepEqual(removed.mcpServers, [])
    assert.deepEqual(removed.skills, [])
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })

    // A lower revision after removal must not resurrect any capability.
    h.state.revision = 2
    h.state.model = true
    h.state.mcp = true
    h.state.skills = true
    const stale = await h.account.sync()
    assert.equal(stale.sync.revision, 3)
    assert.equal(stale.sync.status, 'idle')
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.equal(h.state.entitlementRequests.length > entitlementCalls, true)
  } finally {
    await h.close()
  }
})

test('invalid entitlements keep the last successful snapshot without partial application', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    const registers = h.llm.registerCalls.length
    const updates = h.mcpManager.registerCalls.length

    h.state.revision = 2
    h.state.modelToken = 'model-token-bad'
    h.state.mcpToken = 'mcp-token-bad'
    h.state.invalid = 'skill-path'
    const failed = await h.account.sync()
    assert.equal(failed.sync.status, 'error')
    assert.equal(failed.sync.errorCode, 'ENTITLEMENTS_INVALID_FIELD')
    assert.equal(failed.sync.revision, 1)
    assert.deepEqual(failed.model, { available: true, provider: 'customer-system', model: 'system-chat' })
    assert.deepEqual(failed.mcpServers, [{ id: 'system-tools', status: 'connected' }])
    assert.deepEqual(failed.skills, [{ name: 'customer-follow-up', version: '1.2.0' }])
    assert.equal(h.llm.registerCalls.length, registers)
    assert.equal(h.mcpManager.registerCalls.length, updates)
    assert.equal(h.credentials.getRecordPayload('dsh-customizer/model').token, 'model-token-1')
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), 'mcp-token-1')

    h.state.invalid = null
    const recovered = await h.account.sync()
    assert.equal(recovered.sync.status, 'idle')
    assert.equal(recovered.sync.errorCode, null)
    assert.equal(recovered.sync.revision, 2)
    assert.equal(h.credentials.getRecordPayload('dsh-customizer/model').token, 'model-token-bad')
    assert.equal(h.llm.registerCalls.length, 1)
    assert.equal(h.mcpManager.registerCalls.length, 2)
  } finally {
    await h.close()
  }
})

test('401 triggers exactly one refresh and retry; invalid refresh requires reauthorization', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    const refreshCalls = () => h.state.tokenRequests.filter((entry) => entry.grantType === 'refresh_token').length
    assert.equal(refreshCalls(), 0)

    h.state.force401Next = 1
    const retried = await h.account.sync()
    assert.equal(retried.sync.status, 'idle')
    assert.equal(retried.sync.revision, 1)
    assert.equal(refreshCalls(), 1)
    assert.equal(h.credentials.getRecordPayload('dsh-customizer/oauth').accessToken, h.state.lastAccessToken)

    // Invalid refresh: local session is cleared and the default model restored.
    h.state.tokenMode = 'invalid_grant'
    h.expireAccess()
    const reauth = await h.account.sync()
    assert.equal(reauth.phase, 'error')
    assert.equal(reauth.sync.status, 'error')
    assert.equal(reauth.sync.errorCode, 'REAUTH_REQUIRED')
    assert.equal(reauth.sync.revision, null)
    assert.equal(reauth.sync.lastSuccessAt, null)
    assert.equal(reauth.model.available, false)
    assert.deepEqual(reauth.mcpServers, [])
    assert.deepEqual(reauth.skills, [])
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), undefined)
    assert.equal(JSON.stringify(reauth).includes('access-'), false)
  } finally {
    await h.close()
  }
})

test('account-disabled response stops sync and clears local capabilities', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    h.state.entitlementStatusCode = 403
    h.state.entitlementErrorCode = 'ACCOUNT_DISABLED'
    const state = await h.account.sync()
    assert.equal(state.phase, 'error')
    assert.equal(state.sync.status, 'error')
    assert.equal(state.sync.errorCode, 'ACCOUNT_DISABLED')
    assert.equal(state.sync.revision, null)
    assert.equal(state.model.available, false)
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
  } finally {
    await h.close()
  }
})

test('logout uses a valid access token directly and clears every local resource', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    const sessionsBefore = h.state.sessionRequests.length
    const refreshCalls = () => h.state.tokenRequests.filter((entry) => entry.grantType === 'refresh_token').length
    assert.equal(refreshCalls(), 0)
    const state = await h.account.logout()
    assert.equal(refreshCalls(), 0)
    assert.equal(h.state.sessionRequests.length, sessionsBefore + 1)
    assert.equal(
      h.state.sessionRequests.at(-1).headers.authorization,
      `Bearer ${h.state.lastAccessToken}`,
    )
    assert.deepEqual(state, {
      phase: 'signed-out',
      account: null,
      sync: { status: 'idle', revision: null, lastSuccessAt: null, errorCode: null },
      model: { available: false, provider: null, model: null },
      mcpServers: [],
      skills: [],
    })
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.equal(h.credentials.getRef('DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS'), undefined)
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
    assert.equal(JSON.stringify(state).includes('access-'), false)
  } finally {
    await h.close()
  }
})

test('logout refreshes an expired access token before session revoke and still cleans on network failure', async () => {
  const h = await createAccountHarness()
  try {
    await h.login()
    h.expireAccess()
    const state = await h.account.logout()
    const refreshCalls = h.state.tokenRequests.filter((entry) => entry.grantType === 'refresh_token')
    assert.equal(refreshCalls.length, 1)
    assert.equal(h.state.sessionRequests.length, 1)
    assert.equal(
      h.state.sessionRequests[0].headers.authorization,
      `Bearer ${h.state.lastAccessToken}`,
    )
    assert.equal(state.phase, 'signed-out')
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
  } finally {
    await h.close()
  }

  const baseFetch = globalThis.fetch
  const offline = await createAccountHarness({
    fetchImpl: async (url, init) => {
      if (String(url).endsWith('/session')) throw new TypeError('offline')
      return baseFetch(url, init)
    },
  })
  try {
    await offline.login()
    const state = await offline.account.logout()
    assert.equal(state.phase, 'signed-out')
    assert.deepEqual(state.mcpServers, [])
    assert.equal(offline.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(offline.llm.providers().length, 0)
    assert.equal(offline.mcpManager.registrations.size, 0)
    assert.equal(offline.skills.provider('dsh-customizer'), undefined)
    assert.deepEqual(offline.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
  } finally {
    await offline.close()
  }
})

test('a late entitlements response from an old account generation cannot revive state', async () => {
  const baseFetch = globalThis.fetch
  let release
  const gate = new Promise((resolve) => { release = resolve })
  let enteredResolve
  const entered = new Promise((resolve) => { enteredResolve = resolve })
  let delayed = false
  const h = await createAccountHarness({
    fetchImpl: async (url, init) => {
      if (!delayed && String(url).endsWith('/entitlements')) {
        delayed = true
        enteredResolve()
        await gate
        // Ignore the abort signal to simulate an uncooperative server reply arriving late.
        return baseFetch(String(url), { ...init, signal: undefined })
      }
      return baseFetch(url, init)
    },
  })
  try {
    const authorizationUrl = await h.account.start()
    const oauthState = new URL(authorizationUrl).searchParams.get('state')
    const callback = await h.web.emit(makeRequest({
      url: `/dsh-customizer/oauth/callback?code=late-code&state=${oauthState}`,
      headers: { host: CALLBACK_HOST },
    }))
    assert.equal(callback.status, 200)
    await entered
    const loggingOut = h.account.logout()
    await new Promise((resolve) => setImmediate(resolve))
    release()
    const state = await loggingOut
    assert.equal(state.phase, 'signed-out')
    assert.equal(state.model.available, false)
    assert.deepEqual(state.mcpServers, [])
    assert.deepEqual(state.skills, [])
    assert.deepEqual(h.llm.providers(), [])
    assert.equal(h.mcpManager.registrations.size, 0)
    assert.equal(h.skills.provider('dsh-customizer'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/oauth'), undefined)
    assert.equal(h.credentials.getRecord('dsh-customizer/model'), undefined)
    assert.deepEqual(h.defaults.currentSelection(), {
      provider: 'deepseek',
      model: 'native-model',
    })
  } finally {
    await h.close()
  }
})
