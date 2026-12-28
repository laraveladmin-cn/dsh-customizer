/** Public documentation URL policy shared by the Host, build scripts and tests. */

import { isLoopbackHost } from './url-policy.js'

export const DOCS_BASE_ENV = 'DSH_CUSTOMIZER_DOCS_BASE_URL'
export const DOCS_PLACEHOLDERS = Object.freeze({
  guide: '{{GUIDE_URL}}',
  contract: '{{CONTRACT_URL}}',
  openapi: '{{OPENAPI_URL}}',
})

/** The npm-backed CDN location that becomes public when this exact version is published. */
export function buildDocsBaseUrl({ name, version }) {
  return `https://fastly.jsdelivr.net/npm/${name}@${version}`
}

export function isPublicHttpsUrl(raw) {
  let url
  try {
    url = new URL(String(raw ?? ''))
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (url.username || url.password) return false
  if (url.search || url.hash) return false
  if (isLoopbackHost(url.hostname)) return false
  return Boolean(url.hostname)
}

/**
 * Resolve all public docs from one base. `DSH_CUSTOMIZER_DOCS_BASE_URL`
 * overrides the CDN base for staging/self-hosting without changing code.
 * @returns {{ok: true, base: string, version: string, urls: {guide: string, contract: string, openapi: string}} | {ok: false, code: string}}
 */
export function resolvePublicDocs({ name, version, env = {} }) {
  if (typeof name !== 'string' || !name || typeof version !== 'string' || !version) {
    return { ok: false, code: 'DOCS_URL_INVALID' }
  }
  const override = String(env[DOCS_BASE_ENV] || '').trim().replace(/\/+$/, '')
  const base = override || buildDocsBaseUrl({ name, version })
  const urls = {
    guide: `${base}/lib/SERVER_AGENT_GUIDE.md`,
    contract: `${base}/docs/server-api-contract.md`,
    openapi: `${base}/docs/server-api-openapi.yaml`,
  }
  if (![base, ...Object.values(urls)].every(isPublicHttpsUrl)) {
    return { ok: false, code: 'DOCS_URL_INVALID' }
  }
  return { ok: true, base, version, urls }
}

/** Expand the public-link placeholders in the guide template. */
export function expandDocsTemplate(template, urls) {
  const text = String(template ?? '')
    .replaceAll(DOCS_PLACEHOLDERS.guide, urls.guide)
    .replaceAll(DOCS_PLACEHOLDERS.contract, urls.contract)
    .replaceAll(DOCS_PLACEHOLDERS.openapi, urls.openapi)
  if (/\{\{[A-Z][A-Z0-9_]*\}\}/.test(text)) {
    throw new Error('public docs template contains an unresolved placeholder')
  }
  return text
}
