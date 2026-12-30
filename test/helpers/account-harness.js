import { createAccountService } from '../../src/host/auth/account-service.js'
import {
  baseEntitlements,
  SYSTEM_TRUSTED_ORIGINS,
} from './entitlements.js'
import {
  createFakeWebRequests,
  FakeCredentials,
  FakeDefaultModel,
  FakeLlm,
  FakeMcpManager,
  FakeSkills,
  jsonHeaders,
  makeRequest,
  startTestHttpServer,
} from './account-fakes.js'

export const CALLBACK_ORIGIN = 'http://127.0.0.1:51040'
export const CALLBACK_HOST = '127.0.0.1:51040'

export async function createAccountHarness(options = {}) {
  const credentials = options.credentials || new FakeCredentials()
  const llm = new FakeLlm()
  const defaults = new FakeDefaultModel()
  const mcpManager = new FakeMcpManager()
  const skills = new FakeSkills()
  const web = createFakeWebRequests()
  const warnings = []
  const state = {
    revision: 1,
    model: true,
    mcp: true,
    skills: true,
    modelToken: 'model-token-1',
    mcpToken: 'mcp-token-1',
    skillVersion: '1.2.0',
    invalid: null,
    force401Next: 0,
    tokenMode: 'rotate',
    entitlementStatusCode: 0,
    entitlementErrorCode: null,
    accessCounter: 0,
    refreshCounter: 0,
    lastAccessToken: null,
    lastRefreshToken: null,
    tokenRequests: [],
    entitlementRequests: [],
    sessionRequests: [],
    otherRequests: [],
    ...options.initialState,
  }

  function buildSnapshot() {
    const snapshot = baseEntitlements({ revision: state.revision })
    if (!state.model) snapshot.model = null
    else {
      snapshot.model.token = state.modelToken
      if (options.modelExpiresAt) snapshot.model.expiresAt = options.modelExpiresAt
    }
    if (!state.mcp) snapshot.mcpServers = []
    else snapshot.mcpServers[0].token = state.mcpToken
    if (!state.skills) snapshot.skills = []
    else snapshot.skills[0].version = state.skillVersion
    if (state.invalid === 'skill-path') snapshot.skills[0].resources[0].path = '../escape'
    if (state.invalid === 'missing-model') delete snapshot.model
    if (state.invalid === 'untrusted-mcp') snapshot.mcpServers[0].url = 'https://evil.example/mcp'
    return snapshot
  }

  const server = await startTestHttpServer(async (record, req, res) => {
    if (record.method === 'POST' && record.url === '/token') {
      const form = new URLSearchParams(record.body)
      state.tokenRequests.push({ grantType: form.get('grant_type'), form, headers: record.headers })
      const grantType = form.get('grant_type')
      if (grantType === 'authorization_code') {
        if (state.authCodeMode === 'error') {
          res.writeHead(400, jsonHeaders())
          res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'bad code' }))
          return
        }
        state.accessCounter++
        state.refreshCounter++
        state.lastAccessToken = `access-${state.accessCounter}`
        state.lastRefreshToken = `refresh-${state.refreshCounter}`
        res.writeHead(200, jsonHeaders())
        res.end(JSON.stringify({
          access_token: state.lastAccessToken,
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: state.lastRefreshToken,
          refresh_expires_in: 86400,
          scope: 'customizer:sync',
        }))
        return
      }
      if (grantType === 'refresh_token') {
        if (state.tokenMode === 'invalid_grant') {
          res.writeHead(400, jsonHeaders())
          res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'revoked' }))
          return
        }
        if (form.get('refresh_token') !== state.lastRefreshToken) {
          res.writeHead(400, jsonHeaders())
          res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'reused' }))
          return
        }
        state.accessCounter++
        state.refreshCounter++
        state.lastAccessToken = `access-${state.accessCounter}`
        state.lastRefreshToken = `refresh-${state.refreshCounter}`
        res.writeHead(200, jsonHeaders())
        res.end(JSON.stringify({
          access_token: state.lastAccessToken,
          token_type: 'Bearer',
          expires_in: 3600,
          refresh_token: state.lastRefreshToken,
          refresh_expires_in: 86400,
          scope: 'customizer:sync',
        }))
        return
      }
      res.writeHead(400, jsonHeaders())
      res.end(JSON.stringify({ error: 'unsupported_grant_type' }))
      return
    }
    if (record.method === 'GET' && record.url === '/entitlements') {
      state.entitlementRequests.push({ headers: record.headers })
      if (state.force401Next > 0) {
        state.force401Next--
        res.writeHead(401, jsonHeaders())
        res.end(JSON.stringify({ error: { code: 'INVALID_TOKEN', message: 'stale', retryable: false } }))
        return
      }
      if (state.entitlementStatusCode) {
        res.writeHead(state.entitlementStatusCode, jsonHeaders(
          state.retryAfterSeconds ? { 'retry-after': String(state.retryAfterSeconds) } : {},
        ))
        res.end(JSON.stringify({
          error: {
            code: state.entitlementErrorCode || 'ERROR',
            message: 'test',
            retryable: state.entitlementStatusCode === 429 || state.entitlementStatusCode === 503,
          },
        }))
        return
      }
      if (record.headers.authorization !== `Bearer ${state.lastAccessToken}`) {
        res.writeHead(401, jsonHeaders())
        res.end(JSON.stringify({ error: { code: 'TOKEN_EXPIRED', message: 'expired', retryable: false } }))
        return
      }
      res.writeHead(200, jsonHeaders())
      res.end(JSON.stringify(buildSnapshot()))
      return
    }
    if (record.method === 'POST' && record.url === '/session') {
      state.sessionRequests.push({ headers: record.headers, body: record.body })
      if (state.sessionStatusCode) {
        res.writeHead(state.sessionStatusCode, jsonHeaders())
        res.end(JSON.stringify({ error: { code: 'INVALID_TOKEN', message: 'test', retryable: false } }))
        return
      }
      res.writeHead(204)
      res.end()
      return
    }
    state.otherRequests.push(record)
    res.writeHead(404, jsonHeaders())
    res.end('{}')
  })

  const environmentKey = options.environmentKey || 'env:test'
  const runtimeConfig = {
    ok: true,
    serviceUrl: `${server.url}/bootstrap`,
    trustedOrigins: [...SYSTEM_TRUSTED_ORIGINS],
    manual: false,
    clientId: 'client-1',
    scopes: ['customizer:sync', 'customizer:mcp.write'],
    authorizationUrl: `${server.url}/authorize`,
    tokenUrl: `${server.url}/token`,
    revocationUrl: `${server.url}/revoke`,
    sessionRevokeUrl: `${server.url}/session`,
    entitlementsUrl: `${server.url}/entitlements`,
    intervalSeconds: 300,
  }
  let resolveConfigResult = { ...runtimeConfig }
  const fetchImpl = options.fetchImpl || fetch
  const account = createAccountService({
    resolveRuntimeConfig: async () => resolveConfigResult,
    getEnvironmentKey: () => environmentKey,
    getOrigin: () => options.callbackOrigin || CALLBACK_ORIGIN,
    onWebRequest: web.onWebRequest,
    credentials,
    getCredentials: options.getCredentials,
    getAttachments: options.getAttachments,
    getLlm: () => llm,
    getDefaultModel: () => defaults,
    getMcpManager: () => mcpManager,
    getSkills: () => skills,
    fetchImpl,
    logger: { warn: (line) => warnings.push(line) },
    attemptTimeoutMs: options.attemptTimeoutMs ?? 10 * 60 * 1000,
    requestTimeoutMs: options.requestTimeoutMs ?? 2000,
    syncTimeoutMs: options.syncTimeoutMs ?? 2000,
    revokeTimeoutMs: options.revokeTimeoutMs ?? 2000,
    timers: options.timers,
  })

  async function login({ code = 'auth-code-1', acceptLanguage = 'zh-CN' } = {}) {
    const authorizationUrl = await account.start({ acceptLanguage })
    const parsed = new URL(authorizationUrl)
    const oauthState = parsed.searchParams.get('state')
    const callback = await web.emit(makeRequest({
      url: `/dsh-customizer/oauth/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(oauthState)}`,
      headers: { host: CALLBACK_HOST },
    }))
    await account.sync({ acceptLanguage })
    return { authorizationUrl, parsed, oauthState, callback }
  }

  function expireAccess() {
    const record = credentials.getRecord('dsh-customizer/oauth')
    record.payload.accessExpiresAt = Date.now() - 1000
  }

  return {
    account,
    state,
    credentials,
    llm,
    defaults,
    mcpManager,
    skills,
    web,
    warnings,
    server,
    runtimeConfig,
    setConfigResult(result) { resolveConfigResult = result },
    login,
    expireAccess,
    close: async () => {
      try { await account.dispose() } catch { /* ignore */ }
      await server.close()
    },
  }
}
