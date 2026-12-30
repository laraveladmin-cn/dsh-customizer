/** Pure OAuth 2.0 / PKCE (S256) helpers shared by Host and tests. */

import { BCP47_PATTERN } from './constants.js'
import { isPlainObject } from './localize.js'

const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/
const PKCE_CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/
const STATE_PATTERN = /^[A-Za-z0-9._~-]{16,512}$/
const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** Base64url-encode bytes without padding (works in Node and browsers). */
export function base64UrlEncode(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes || [])
  let out = ''
  for (let i = 0; i < input.length; i += 3) {
    const b0 = input[i]
    const b1 = i + 1 < input.length ? input[i + 1] : 0
    const b2 = i + 2 < input.length ? input[i + 2] : 0
    out += BASE64URL_ALPHABET[b0 >> 2]
    out += BASE64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)]
    if (i + 1 < input.length) out += BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)]
    if (i + 2 < input.length) out += BASE64URL_ALPHABET[b2 & 0x3f]
  }
  return out
}

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]

function rotr(value, bits) {
  return (value >>> bits) | (value << (32 - bits))
}

/** Pure SHA-256 over ASCII/byte input; used for PKCE so shared logic stays Node-free. */
export function sha256Bytes(input) {
  const message = input instanceof Uint8Array ? input : Uint8Array.from(input || [])
  const bitLength = message.length * 8
  const paddedLength = (((message.length + 9) + 63) >> 6) << 6
  const padded = new Uint8Array(paddedLength)
  padded.set(message)
  padded[message.length] = 0x80
  const high = Math.floor(bitLength / 0x100000000)
  const low = bitLength >>> 0
  padded[paddedLength - 8] = (high >>> 24) & 0xff
  padded[paddedLength - 7] = (high >>> 16) & 0xff
  padded[paddedLength - 6] = (high >>> 8) & 0xff
  padded[paddedLength - 5] = high & 0xff
  padded[paddedLength - 4] = (low >>> 24) & 0xff
  padded[paddedLength - 3] = (low >>> 16) & 0xff
  padded[paddedLength - 2] = (low >>> 8) & 0xff
  padded[paddedLength - 1] = low & 0xff

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]
  const w = new Uint32Array(64)
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4
      w[i] = ((padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3]) >>> 0
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const temp1 = (h + s1 + ch + SHA256_K[i] + w[i]) >>> 0
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b) ^ (a & c) ^ (b & c)
      const temp2 = (s0 + maj) >>> 0
      h = g
      g = f
      f = e
      e = (d + temp1) >>> 0
      d = c
      c = b
      b = a
      a = (temp1 + temp2) >>> 0
    }
    hash[0] = (hash[0] + a) >>> 0
    hash[1] = (hash[1] + b) >>> 0
    hash[2] = (hash[2] + c) >>> 0
    hash[3] = (hash[3] + d) >>> 0
    hash[4] = (hash[4] + e) >>> 0
    hash[5] = (hash[5] + f) >>> 0
    hash[6] = (hash[6] + g) >>> 0
    hash[7] = (hash[7] + h) >>> 0
  }
  const out = new Uint8Array(32)
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (hash[i] >>> 24) & 0xff
    out[i * 4 + 1] = (hash[i] >>> 16) & 0xff
    out[i * 4 + 2] = (hash[i] >>> 8) & 0xff
    out[i * 4 + 3] = hash[i] & 0xff
  }
  return out
}

function asciiBytes(value) {
  const out = new Uint8Array(value.length)
  for (let i = 0; i < value.length; i++) out[i] = value.charCodeAt(i) & 0x7f
  return out
}

export function isValidCodeVerifier(value) {
  return typeof value === 'string' && PKCE_VERIFIER_PATTERN.test(value)
}

export function isValidCodeChallenge(value) {
  return typeof value === 'string' && PKCE_CHALLENGE_PATTERN.test(value)
}

export function isValidState(value) {
  return typeof value === 'string' && STATE_PATTERN.test(value)
}

/** Compute the RFC 7636 S256 challenge for a valid verifier. */
export function createCodeChallenge(verifier) {
  if (!isValidCodeVerifier(verifier)) throw new TypeError('INVALID_CODE_VERIFIER')
  return base64UrlEncode(sha256Bytes(asciiBytes(verifier)))
}

/**
 * Build the OAuth authorization URL with the fixed public-client parameters.
 * @returns {{ok: true, url: string} | {ok: false, code: string}}
 */
export function buildAuthorizationUrl({
  authorizationUrl,
  clientId,
  redirectUri,
  state,
  codeChallenge,
  scopes = [],
  uiLocales = [],
} = {}) {
  let url
  try {
    url = new URL(String(authorizationUrl || ''))
  } catch {
    return { ok: false, code: 'AUTH_URL_INVALID' }
  }
  if (!['https:', 'http:'].includes(url.protocol)) return { ok: false, code: 'AUTH_URL_INVALID' }
  if (url.username || url.password) return { ok: false, code: 'AUTH_URL_INVALID' }
  if (typeof clientId !== 'string' || !clientId.trim()) return { ok: false, code: 'CLIENT_ID_REQUIRED' }
  if (typeof redirectUri !== 'string' || !redirectUri) return { ok: false, code: 'REDIRECT_URI_REQUIRED' }
  if (!isValidState(state)) return { ok: false, code: 'STATE_INVALID' }
  if (!isValidCodeChallenge(codeChallenge)) return { ok: false, code: 'CODE_CHALLENGE_INVALID' }
  const params = url.searchParams
  params.set('response_type', 'code')
  params.set('client_id', clientId)
  params.set('redirect_uri', redirectUri)
  params.set('state', state)
  params.set('code_challenge', codeChallenge)
  params.set('code_challenge_method', 'S256')
  const scope = (Array.isArray(scopes) ? scopes : []).map((item) => String(item).trim()).filter(Boolean)
  if (scope.length > 0) params.set('scope', scope.join(' '))
  const locales = (Array.isArray(uiLocales) ? uiLocales : [])
    .map((item) => String(item).trim().replace(/_/g, '-'))
    .filter((item) => item && BCP47_PATTERN.test(item))
  if (locales.length > 0) params.set('ui_locales', locales.join(' '))
  return { ok: true, url: url.href }
}

/** Validate the token endpoint's JSON body (already parsed) and return detached tokens. */
export function validateTokenResponse(raw) {
  if (!isPlainObject(raw)) return { ok: false, code: 'TOKEN_RESPONSE_INVALID' }
  const { access_token: accessToken, refresh_token: refreshToken, token_type: tokenType } = raw
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'access_token' }
  }
  if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'refresh_token' }
  }
  if (typeof tokenType !== 'string' || tokenType.toLowerCase() !== 'bearer') {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'token_type' }
  }
  if (!Number.isInteger(raw.expires_in) || raw.expires_in <= 0) {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'expires_in' }
  }
  if (!Number.isInteger(raw.refresh_expires_in) || raw.refresh_expires_in <= 0) {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'refresh_expires_in' }
  }
  if (raw.scope !== undefined && typeof raw.scope !== 'string') {
    return { ok: false, code: 'TOKEN_RESPONSE_INVALID', field: 'scope' }
  }
  return {
    ok: true,
    tokens: {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: raw.expires_in,
      refreshExpiresIn: raw.refresh_expires_in,
      ...(raw.scope === undefined ? {} : { scope: raw.scope }),
    },
  }
}

export function oauthErrorName(raw) {
  if (!isPlainObject(raw) || typeof raw.error !== 'string' || !raw.error) return null
  return raw.error
}

/** UI locales from an Accept-Language header, without q values. */
export function uiLocalesFromAcceptLanguage(header) {
  const out = []
  for (const part of String(header || '').split(',')) {
    const [tagRaw, ...params] = part.trim().split(';')
    const tag = tagRaw.trim().replace(/_/g, '-')
    if (!tag || !BCP47_PATTERN.test(tag)) continue
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
    if (q && Number(q.slice(2)) === 0) continue
    if (!out.some((item) => item.toLowerCase() === tag.toLowerCase())) out.push(tag)
  }
  return out
}
