import test from 'node:test'
import assert from 'node:assert/strict'

import { createCredentialStore } from '../../src/host/auth/credential-store.js'
import { createTokenManager } from '../../src/host/auth/token-manager.js'
import { ACCOUNT_ERROR_CODES } from '../../src/shared/errors.js'
import {
  FakeCredentials,
  jsonHeaders,
  startTestHttpServer,
} from '../helpers/account-fakes.js'

function oauthRecord({ tokenUrl, sessionRevokeUrl, accessExpiresAt, refreshExpiresAt }) {
  return {
    version: 1,
    environmentKey: 'env',
    sessionId: 's1',
    endpoints: {
      tokenUrl,
      sessionRevokeUrl,
      revocationUrl: `${tokenUrl}/revoke`,
      clientId: 'client-1',
    },
    accessToken: 'access-old',
    refreshToken: 'refresh-1',
    accessExpiresAt,
    refreshExpiresAt,
    scope: 'customizer:sync',
    account: { id: 'u1', displayName: '用户' },
    mcpRefs: [],
  }
}

async function tokenServer() {
  let refreshMode = 'rotate'
  let refreshCount = 0
  let release = null
  let delay = false
  const server = await startTestHttpServer(async (record, req, res) => {
    if (record.method === 'POST' && record.url === '/token') {
      refreshCount++
      if (delay) await new Promise((resolve) => { release = resolve })
      if (refreshMode === 'rotate') {
        res.writeHead(200, jsonHeaders())
        res.end(JSON.stringify({
          access_token: `access-${refreshCount + 1}`,
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: `refresh-${refreshCount + 1}`,
          refresh_expires_in: 7200,
          scope: 'customizer:sync',
        }))
        return
      }
      res.writeHead(400, jsonHeaders())
      res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'refresh reused' }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  return {
    server,
    get refreshCount() { return refreshCount },
    set mode(value) { refreshMode = value },
    enableDelay() { delay = true },
    release() { release?.(); release = null },
  }
}

test('token manager refreshes single-flight and atomically rotates the refresh token', async () => {
  const control = await tokenServer()
  try {
    const credentials = new FakeCredentials()
    const store = createCredentialStore({ credentials })
    const now = Date.now()
    await store.writeOAuth(oauthRecord({
      tokenUrl: `${control.server.url}/token`,
      sessionRevokeUrl: `${control.server.url}/session`,
      accessExpiresAt: now - 1000,
      refreshExpiresAt: now + 3600_000,
    }))
    const manager = createTokenManager({ credentialStore: store, requestTimeoutMs: 2000 })
    const session = {
      sessionId: 's1',
      endpoints: {
        tokenUrl: `${control.server.url}/token`,
        clientId: 'client-1',
        sessionRevokeUrl: `${control.server.url}/session`,
      },
      abort: new AbortController(),
      generation: 1,
    }
    const isCurrent = () => true
    control.enableDelay()
    const pending = Promise.all([
      manager.getAccessToken(session, {}, isCurrent),
      manager.getAccessToken(session, {}, isCurrent),
      manager.getAccessToken(session, { force: true, staleAccessToken: 'access-old' }, isCurrent),
    ])
    // Wait until the single refresh request reaches the token server.
    while (control.refreshCount === 0) await new Promise((resolve) => setImmediate(resolve))
    await new Promise((resolve) => setTimeout(resolve, 10))
    control.release()
    const results = await pending
    assert.equal(control.refreshCount, 1)
    for (const result of results) {
      assert.equal(result.ok, true)
      assert.equal(result.token, 'access-2')
    }
    const stored = credentials.getRecordPayload('dsh-customizer/oauth')
    assert.equal(stored.accessToken, 'access-2')
    assert.equal(stored.refreshToken, 'refresh-2')
    assert.equal(stored.accessExpiresAt > Date.now(), true)
    assert.equal(stored.sessionId, 's1')
  } finally {
    await control.server.close()
  }
})

test('token manager keeps fresh access tokens and reports transient vs reauth failures', async () => {
  const control = await tokenServer()
  try {
    const credentials = new FakeCredentials()
    const store = createCredentialStore({ credentials })
    const now = Date.now()
    const payload = oauthRecord({
      tokenUrl: `${control.server.url}/token`,
      sessionRevokeUrl: `${control.server.url}/session`,
      accessExpiresAt: now + 3600_000,
      refreshExpiresAt: now + 3600_000,
    })
    await store.writeOAuth(payload)
    const session = {
      sessionId: 's1',
      endpoints: { tokenUrl: payload.endpoints.tokenUrl, clientId: 'client-1' },
      abort: new AbortController(),
      generation: 1,
    }
    const manager = createTokenManager({ credentialStore: store, requestTimeoutMs: 2000 })
    const fresh = await manager.getAccessToken(session, {}, () => true)
    assert.equal(fresh.ok, true)
    assert.equal(fresh.token, 'access-old')
    assert.equal(control.refreshCount, 0)

    // Expire access and make the refresh fail with invalid_grant.
    await store.modifyOAuth((current) => ({ ...current, accessExpiresAt: now - 1000 }))
    control.mode = 'invalid_grant'
    const reauth = await manager.getAccessToken(session, {}, () => true)
    assert.equal(reauth.ok, false)
    assert.equal(reauth.reauth, true)
    assert.equal(reauth.code, ACCOUNT_ERROR_CODES.REAUTH_REQUIRED)
    const unchanged = credentials.getRecordPayload('dsh-customizer/oauth')
    assert.equal(unchanged.refreshToken, 'refresh-1')

    // Transient network failure keeps the session and reports a retryable error.
    const networkManager = createTokenManager({
      credentialStore: store,
      requestTimeoutMs: 2000,
      fetchImpl: async () => { throw new TypeError('offline') },
    })
    control.mode = 'rotate'
    const transient = await networkManager.getAccessToken(session, {}, () => true)
    assert.equal(transient.ok, false)
    assert.equal(transient.reauth, false)
    assert.equal(transient.code, ACCOUNT_ERROR_CODES.NETWORK_ERROR)
  } finally {
    await control.server.close()
  }
})

test('token manager discards a rotated result when the account generation changed', async () => {
  const control = await tokenServer()
  try {
    const credentials = new FakeCredentials()
    const store = createCredentialStore({ credentials })
    const now = Date.now()
    await store.writeOAuth(oauthRecord({
      tokenUrl: `${control.server.url}/token`,
      sessionRevokeUrl: `${control.server.url}/session`,
      accessExpiresAt: now - 1000,
      refreshExpiresAt: now + 3600_000,
    }))
    let current = true
    const manager = createTokenManager({ credentialStore: store, requestTimeoutMs: 2000 })
    const session = {
      sessionId: 's1',
      endpoints: { tokenUrl: `${control.server.url}/token`, clientId: 'client-1' },
      abort: new AbortController(),
      generation: 1,
    }
    control.enableDelay()
    const pending = manager.getAccessToken(session, {}, () => current)
    while (control.refreshCount === 0) await new Promise((resolve) => setImmediate(resolve))
    current = false
    control.release()
    const result = await pending
    assert.equal(result.ok, false)
    assert.equal(result.code, ACCOUNT_ERROR_CODES.SESSION_CHANGED)
    const stored = credentials.getRecordPayload('dsh-customizer/oauth')
    assert.equal(stored.accessToken, 'access-old')
    assert.equal(stored.refreshToken, 'refresh-1')
  } finally {
    await control.server.close()
  }
})
