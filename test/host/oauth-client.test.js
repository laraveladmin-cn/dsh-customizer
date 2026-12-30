import test from 'node:test'
import assert from 'node:assert/strict'

import {
  exchangeAuthorizationCode,
  fetchEntitlements,
  readBounded,
  refreshOAuthTokens,
  revokeSession,
} from '../../src/host/auth/oauth-client.js'
import { ACCOUNT_ERROR_CODES } from '../../src/shared/errors.js'
import {
  baseEntitlements,
  SYSTEM_SERVICE_URL,
  SYSTEM_TRUSTED_ORIGINS,
} from '../helpers/entitlements.js'
import {
  jsonHeaders,
  startTestHttpServer,
} from '../helpers/account-fakes.js'

function tokenResponse(overrides = {}) {
  return {
    access_token: 'access-1',
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: 'refresh-1',
    refresh_expires_in: 86400,
    scope: 'customizer:sync',
    ...overrides,
  }
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, jsonHeaders(headers))
  res.end(JSON.stringify(body))
}

test('OAuth client exchanges code and refreshes with form fields only', async () => {
  let mode = 'code'
  const server = await startTestHttpServer(async (record, req, res) => {
    if (record.method === 'POST' && record.url === '/token') {
      if (mode === 'code') return sendJson(res, 200, tokenResponse())
      if (mode === 'refresh') return sendJson(res, 200, tokenResponse({
        access_token: 'access-2',
        refresh_token: 'refresh-2',
      }))
      if (mode === 'oauth-error') {
        return sendJson(res, 400, { error: 'invalid_grant', error_description: 'old refresh' })
      }
      if (mode === 'redirect') {
        res.writeHead(302, { location: 'https://evil.example/token', 'cache-control': 'no-store' })
        res.end()
        return
      }
      if (mode === 'no-store') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify(tokenResponse()))
        return
      }
      if (mode === 'invalid-fields') {
        return sendJson(res, 200, tokenResponse({ token_type: 'mac' }))
      }
      if (mode === 'too-large') {
        return sendJson(res, 200, tokenResponse({ access_token: 'a'.repeat(17 * 1024) }))
      }
      if (mode === 'bad-json') {
        res.writeHead(200, jsonHeaders())
        res.end('{')
        return
      }
    }
    res.writeHead(404, jsonHeaders())
    res.end('{}')
  })
  try {
    const exchanged = await exchangeAuthorizationCode({
      tokenUrl: `${server.url}/token`,
      clientId: 'dsh-customizer-public',
      code: 'code-123',
      redirectUri: 'http://127.0.0.1:51040/dsh-customizer/oauth/callback',
      codeVerifier: 'v'.repeat(43),
    })
    assert.equal(exchanged.ok, true)
    assert.equal(exchanged.tokens.accessToken, 'access-1')
    assert.equal(exchanged.tokens.refreshToken, 'refresh-1')
    assert.equal(exchanged.tokens.tokenType, 'Bearer')
    assert.equal(exchanged.tokens.expiresIn, 3600)
    const sent = server.requests.at(-1)
    assert.equal(sent.headers['content-type'], 'application/x-www-form-urlencoded')
    const form = new URLSearchParams(sent.body)
    assert.equal(form.get('grant_type'), 'authorization_code')
    assert.equal(form.get('code'), 'code-123')
    assert.equal(form.get('client_id'), 'dsh-customizer-public')
    assert.equal(form.get('redirect_uri'), 'http://127.0.0.1:51040/dsh-customizer/oauth/callback')
    assert.equal(form.get('code_verifier'), 'v'.repeat(43))
    assert.equal(form.has('client_secret'), false)

    mode = 'refresh'
    const refreshed = await refreshOAuthTokens({
      tokenUrl: `${server.url}/token`,
      clientId: 'dsh-customizer-public',
      refreshToken: 'refresh-1',
    })
    assert.equal(refreshed.ok, true)
    assert.equal(refreshed.tokens.accessToken, 'access-2')
    assert.equal(refreshed.tokens.refreshToken, 'refresh-2')
    const refreshForm = new URLSearchParams(server.requests.at(-1).body)
    assert.equal(refreshForm.get('grant_type'), 'refresh_token')
    assert.equal(refreshForm.get('refresh_token'), 'refresh-1')
    assert.equal(refreshForm.has('client_secret'), false)

    mode = 'oauth-error'
    const denied = await refreshOAuthTokens({
      tokenUrl: `${server.url}/token`,
      clientId: 'c',
      refreshToken: 'old',
    })
    assert.equal(denied.ok, false)
    assert.equal(denied.failure.oauthError, 'invalid_grant')
    assert.equal(denied.failure.errorCode, 'AUTH_FAILED')
    assert.equal(denied.failure.retryable, false)
    assert.equal(JSON.stringify(denied).includes('old'), false)

    mode = 'no-store'
    assert.equal((await refreshOAuthTokens({ tokenUrl: `${server.url}/token`, clientId: 'c', refreshToken: 'r' })).failure.errorCode, 'TOKEN_CACHE_CONTROL')
    mode = 'invalid-fields'
    assert.equal((await refreshOAuthTokens({ tokenUrl: `${server.url}/token`, clientId: 'c', refreshToken: 'r' })).failure.errorCode, 'TOKEN_RESPONSE_INVALID')
    mode = 'too-large'
    assert.equal((await refreshOAuthTokens({ tokenUrl: `${server.url}/token`, clientId: 'c', refreshToken: 'r' })).failure.errorCode, 'TOKEN_RESPONSE_INVALID')
    mode = 'bad-json'
    assert.equal((await refreshOAuthTokens({ tokenUrl: `${server.url}/token`, clientId: 'c', refreshToken: 'r' })).failure.errorCode, 'TOKEN_RESPONSE_INVALID')
    mode = 'redirect'
    assert.equal((await refreshOAuthTokens({ tokenUrl: `${server.url}/token`, clientId: 'c', refreshToken: 'r' })).failure.errorCode, 'REDIRECT_NOT_ALLOWED')
  } finally {
    await server.close()
  }
})

test('OAuth token requests classify timeouts, network failures and missing config', async () => {
  const noUrl = await exchangeAuthorizationCode({ tokenUrl: '', clientId: 'c', code: 'x', redirectUri: 'y', codeVerifier: 'v' })
  assert.equal(noUrl.ok, false)
  assert.equal(noUrl.failure.errorCode, ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING)

  const timeout = await refreshOAuthTokens({
    tokenUrl: 'https://custom.example.com/token',
    clientId: 'c',
    refreshToken: 'r',
    timeoutMs: 5,
    fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    }),
  })
  assert.equal(timeout.ok, false)
  assert.equal(timeout.failure.errorCode, ACCOUNT_ERROR_CODES.TIMEOUT)
  assert.equal(timeout.failure.retryable, true)

  const network = await refreshOAuthTokens({
    tokenUrl: 'https://custom.example.com/token',
    clientId: 'c',
    refreshToken: 'r',
    fetchImpl: async () => { throw new TypeError('network down') },
  })
  assert.equal(network.ok, false)
  assert.equal(network.failure.errorCode, ACCOUNT_ERROR_CODES.NETWORK_ERROR)
  assert.equal(network.failure.retryable, true)
})

test('session revoke sends Bearer access and parses error envelopes', async () => {
  let status = 204
  const server = await startTestHttpServer(async (record, req, res) => {
    if (record.url === '/session') {
      if (status === 204) {
        res.writeHead(204)
        res.end()
        return
      }
      return sendJson(res, status, { error: { code: 'INVALID_TOKEN', message: 'gone', retryable: false } })
    }
    res.writeHead(404)
    res.end()
  })
  try {
    const ok = await revokeSession({
      sessionRevokeUrl: `${server.url}/session`,
      accessToken: 'access-secret',
    })
    assert.equal(ok.ok, true)
    assert.equal(ok.status, 204)
    const sent = server.requests.at(-1)
    assert.equal(sent.method, 'POST')
    assert.equal(sent.headers.authorization, 'Bearer access-secret')
    assert.equal(sent.body, '')

    status = 401
    const rejected = await revokeSession({
      sessionRevokeUrl: `${server.url}/session`,
      accessToken: 'access-secret',
    })
    assert.equal(rejected.ok, false)
    assert.equal(rejected.status, 401)
    assert.equal(rejected.errorCode, 'INVALID_TOKEN')
    assert.equal(JSON.stringify(rejected).includes('access-secret'), false)
  } finally {
    await server.close()
  }
  const missing = await revokeSession({ sessionRevokeUrl: '', accessToken: 'a' })
  assert.equal(missing.ok, false)
  assert.equal(missing.errorCode, ACCOUNT_ERROR_CODES.AUTH_CONFIG_MISSING)
})

test('entitlements fetch validates schema, trust, cache headers, status and retry metadata', async () => {
  let mode = 'ok'
  const server = await startTestHttpServer(async (record, req, res) => {
    if (record.url !== '/entitlements') {
      res.writeHead(404)
      res.end()
      return
    }
    if (mode === 'ok') {
      const snapshot = baseEntitlements()
      return sendJson(res, 200, snapshot)
    }
    if (mode === 'invalid-field') {
      const snapshot = baseEntitlements()
      snapshot.skills[0].resources[0].path = '../escape'
      return sendJson(res, 200, snapshot)
    }
    if (mode === 'untrusted') {
      const snapshot = baseEntitlements()
      snapshot.mcpServers[0].url = 'https://evil.example/mcp'
      return sendJson(res, 200, snapshot)
    }
    if (mode === 'no-store') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(baseEntitlements()))
      return
    }
    if (mode === '401') {
      return sendJson(res, 401, { error: { code: 'TOKEN_EXPIRED', message: 'expired', retryable: false } })
    }
    if (mode === '429') {
      return sendJson(res, 429, { error: { code: 'RATE_LIMITED', message: 'slow', retryable: true } }, {
        'retry-after': '7',
      })
    }
    if (mode === 'oversize') {
      res.writeHead(200, jsonHeaders({ 'content-length': String(5 * 1024 * 1024) }))
      res.end('{}')
      return
    }
    res.writeHead(500, jsonHeaders())
    res.end('{}')
  })
  const options = {
    entitlementsUrl: `${server.url}/entitlements`,
    accessToken: 'access-secret',
    acceptLanguage: 'zh-CN',
    serviceUrl: SYSTEM_SERVICE_URL,
    trustedOrigins: SYSTEM_TRUSTED_ORIGINS,
  }
  try {
    const ok = await fetchEntitlements(options)
    assert.equal(ok.ok, true)
    assert.equal(ok.snapshot.revision, 1)
    assert.equal(ok.snapshot.model.token, 'model-token-1')
    const sent = server.requests.at(-1)
    assert.equal(sent.headers.authorization, 'Bearer access-secret')
    assert.equal(sent.headers['accept-language'], 'zh-CN')

    mode = 'invalid-field'
    const invalid = await fetchEntitlements(options)
    assert.equal(invalid.ok, false)
    assert.equal(invalid.failure.errorCode, ACCOUNT_ERROR_CODES.ENTITLEMENTS_INVALID_FIELD)
    assert.equal(invalid.failure.field, 'skills[0].resources[0].path')

    mode = 'untrusted'
    const untrusted = await fetchEntitlements(options)
    assert.equal(untrusted.ok, false)
    assert.equal(untrusted.failure.errorCode, 'UNTRUSTED_ORIGIN')
    assert.equal(untrusted.failure.field, 'mcpServers[0].url')

    mode = 'no-store'
    const noStore = await fetchEntitlements(options)
    assert.equal(noStore.ok, false)
    assert.equal(noStore.failure.errorCode, ACCOUNT_ERROR_CODES.ENTITLEMENTS_CACHE_CONTROL)

    mode = '401'
    const unauthorized = await fetchEntitlements(options)
    assert.equal(unauthorized.ok, false)
    assert.equal(unauthorized.failure.status, 401)
    assert.equal(unauthorized.failure.errorCode, 'TOKEN_EXPIRED')
    assert.equal(unauthorized.failure.retryable, false)

    mode = '429'
    const limited = await fetchEntitlements(options)
    assert.equal(limited.ok, false)
    assert.equal(limited.failure.status, 429)
    assert.equal(limited.failure.errorCode, 'RATE_LIMITED')
    assert.equal(limited.failure.retryable, true)
    assert.equal(limited.failure.retryAfterSeconds, 7)

    mode = 'oversize'
    const oversize = await fetchEntitlements(options)
    assert.equal(oversize.ok, false)
    assert.equal(oversize.failure.errorCode, ACCOUNT_ERROR_CODES.ENTITLEMENTS_TOO_LARGE)
  } finally {
    await server.close()
  }
})

test('readBounded enforces both declared and streamed byte limits', async () => {
  const declared = {
    headers: new Headers({ 'content-length': '100' }),
    body: null,
    arrayBuffer: async () => new ArrayBuffer(0),
  }
  await assert.rejects(() => readBounded(declared, 10), /response too large/)
  const stream = new Response('0123456789abcdef')
  await assert.rejects(() => readBounded(stream, 5), /response too large/)
  const ok = await readBounded(new Response('abc'), 5)
  assert.equal(ok.toString('utf8'), 'abc')
})
