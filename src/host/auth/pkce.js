import { randomBytes, timingSafeEqual } from 'node:crypto'

import { createCodeChallenge, isValidState } from '../../shared/oauth.js'

/** Generate a high-entropy PKCE S256 verifier/challenge pair (43-char verifier). */
export function createPkcePair() {
  const verifier = randomBytes(32).toString('base64url')
  return { verifier, challenge: createCodeChallenge(verifier) }
}

/** Generate a one-time OAuth state value valid for the plugin's state grammar. */
export function createOAuthState() {
  const state = randomBytes(32).toString('base64url')
  if (!isValidState(state)) throw new Error('failed to generate a valid OAuth state')
  return state
}

/** Constant-time string comparison that never throws on length mismatch. */
export function safeEqual(left, right) {
  const a = Buffer.from(String(left ?? ''), 'utf8')
  const b = Buffer.from(String(right ?? ''), 'utf8')
  if (a.length !== b.length) return false
  if (a.length === 0) return true
  return timingSafeEqual(a, b)
}
