import test from 'node:test'
import assert from 'node:assert/strict'

import {
  base64UrlEncode,
  buildAuthorizationUrl,
  createCodeChallenge,
  isValidCodeChallenge,
  isValidCodeVerifier,
  isValidState,
  sha256Bytes,
  uiLocalesFromAcceptLanguage,
  validateTokenResponse,
} from '../../src/shared/oauth.js'

test('PKCE S256 matches the RFC 7636 test vector', () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
  assert.equal(createCodeChallenge(verifier), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  assert.equal(isValidCodeVerifier(verifier), true)
  assert.equal(isValidCodeVerifier('short'), false)
  assert.equal(isValidCodeVerifier('a'.repeat(129)), false)
  assert.equal(isValidCodeVerifier(`${'a'.repeat(42)}!`), false)
  assert.equal(isValidCodeChallenge(createCodeChallenge(verifier)), true)
  assert.equal(isValidCodeChallenge('short'), false)
  assert.throws(() => createCodeChallenge('short'), /INVALID_CODE_VERIFIER/)
  assert.equal(base64UrlEncode(Uint8Array.from([0xfb, 0xff])), '-_8')
  assert.deepEqual([...sha256Bytes(new TextEncoder().encode('abc'))].slice(0, 4), [0xba, 0x78, 0x16, 0xbf])
})

test('OAuth state validation and authorization URL construction are strict', () => {
  const state = 's'.repeat(32)
  assert.equal(isValidState(state), true)
  assert.equal(isValidState('short'), false)
  assert.equal(isValidState('has spaces in the state value'), false)
  const challenge = createCodeChallenge('a'.repeat(43))
  const built = buildAuthorizationUrl({
    authorizationUrl: 'https://custom.example.com/oauth/authorize?tenant=1',
    clientId: 'dsh-customizer-public',
    redirectUri: 'http://127.0.0.1:51040/dsh-customizer/oauth/callback',
    state,
    codeChallenge: challenge,
    scopes: ['customizer:sync', 'customizer:mcp.write'],
    uiLocales: ['zh-CN', 'en'],
  })
  assert.equal(built.ok, true)
  const url = new URL(built.url)
  assert.equal(url.searchParams.get('response_type'), 'code')
  assert.equal(url.searchParams.get('client_id'), 'dsh-customizer-public')
  assert.equal(url.searchParams.get('redirect_uri'), 'http://127.0.0.1:51040/dsh-customizer/oauth/callback')
  assert.equal(url.searchParams.get('state'), state)
  assert.equal(url.searchParams.get('code_challenge'), challenge)
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
  assert.equal(url.searchParams.get('scope'), 'customizer:sync customizer:mcp.write')
  assert.equal(url.searchParams.get('ui_locales'), 'zh-CN en')
  assert.equal(url.searchParams.get('tenant'), '1')
  assert.equal(url.searchParams.has('client_secret'), false)

  assert.equal(buildAuthorizationUrl({
    authorizationUrl: 'https://custom.example.com/oauth/authorize',
    clientId: 'c',
    redirectUri: 'http://127.0.0.1:1/cb',
    state,
    codeChallenge: challenge,
    scopes: [],
  }).ok, true)
  const emptyScope = new URL(buildAuthorizationUrl({
    authorizationUrl: 'https://custom.example.com/oauth/authorize',
    clientId: 'c',
    redirectUri: 'http://127.0.0.1:1/cb',
    state,
    codeChallenge: challenge,
    scopes: [],
  }).url)
  assert.equal(emptyScope.searchParams.has('scope'), false)
  assert.equal(emptyScope.searchParams.has('ui_locales'), false)

  assert.equal(buildAuthorizationUrl({ authorizationUrl: 'not a url', clientId: 'c', redirectUri: 'x', state, codeChallenge: challenge }).ok, false)
  assert.equal(buildAuthorizationUrl({ authorizationUrl: 'https://a.test/auth', clientId: '', redirectUri: 'x', state, codeChallenge: challenge }).ok, false)
  assert.equal(buildAuthorizationUrl({ authorizationUrl: 'https://a.test/auth', clientId: 'c', redirectUri: 'x', state: 'x', codeChallenge: challenge }).code, 'STATE_INVALID')
  assert.equal(buildAuthorizationUrl({ authorizationUrl: 'https://a.test/auth', clientId: 'c', redirectUri: 'x', state, codeChallenge: 'short' }).code, 'CODE_CHALLENGE_INVALID')
  assert.equal(buildAuthorizationUrl({ authorizationUrl: 'https://user:pass@a.test/auth', clientId: 'c', redirectUri: 'x', state, codeChallenge: challenge }).ok, false)
})

test('token response validation requires complete Bearer tokens with positive TTLs', () => {
  const good = validateTokenResponse({
    access_token: 'access',
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: 'refresh',
    refresh_expires_in: 1000,
    scope: 'a b',
    unknown: 'ignored',
  })
  assert.equal(good.ok, true)
  assert.deepEqual(good.tokens, {
    accessToken: 'access',
    refreshToken: 'refresh',
    tokenType: 'Bearer',
    expiresIn: 3600,
    refreshExpiresIn: 1000,
    scope: 'a b',
  })
  for (const bad of [
    { ...goodBase(), token_type: 'mac' },
    { ...goodBase(), expires_in: 0 },
    { ...goodBase(), expires_in: 1.5 },
    { ...goodBase(), refresh_expires_in: -1 },
    { ...goodBase(), access_token: '' },
    { ...goodBase(), refresh_token: undefined },
    { ...goodBase(), scope: 3 },
  ]) {
    assert.equal(validateTokenResponse(bad).ok, false)
  }
  assert.equal(validateTokenResponse(null).ok, false)
})

function goodBase() {
  return {
    access_token: 'a',
    token_type: 'Bearer',
    expires_in: 60,
    refresh_token: 'r',
    refresh_expires_in: 60,
  }
}

test('Accept-Language parsing keeps valid tags for ui_locales', () => {
  assert.deepEqual(uiLocalesFromAcceptLanguage('zh-TW, zh;q=0.8, en;q=0, *_x'), ['zh-TW', 'zh'])
  assert.deepEqual(uiLocalesFromAcceptLanguage(''), [])
  assert.deepEqual(uiLocalesFromAcceptLanguage('zh_CN;q=0.9, en'), ['zh-CN', 'en'])
})
