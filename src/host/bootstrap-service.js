import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { MAX_BOOTSTRAP_BYTES } from '../shared/constants.js'
import { validateBootstrap } from '../shared/bootstrap.js'
import { validateServiceUrl } from '../shared/url-policy.js'
import { resolveBootstrapCacheFile } from './paths.js'

const CACHE_MAX_AGE_MS = 30_000

/**
 * Fetch and validate a server bootstrap response. Never follows redirects and
 * never reads beyond the contract body limit.
 */
export async function fetchBootstrap({
  serviceUrl,
  trustedOrigins = [],
  acceptLanguage = '',
  fetchImpl = fetch,
  timeoutMs = 10_000,
  now = () => new Date(),
} = {}) {
  const base = validateServiceUrl(serviceUrl)
  if (!base.ok) return { ok: false, code: base.code, field: 'serviceUrl' }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response
  try {
    response = await fetchImpl(base.url.href, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        accept: 'application/json',
        ...(acceptLanguage ? { 'accept-language': acceptLanguage } : {}),
      },
      signal: controller.signal,
    })
  } catch {
    return { ok: false, code: controller.signal.aborted ? 'BOOTSTRAP_TIMEOUT' : 'BOOTSTRAP_NETWORK', field: 'serviceUrl' }
  } finally {
    clearTimeout(timer)
  }
  if (response.status >= 300 && response.status < 400) {
    return { ok: false, code: 'BOOTSTRAP_REDIRECT', field: 'serviceUrl' }
  }
  if (response.status !== 200) {
    return { ok: false, code: 'BOOTSTRAP_HTTP', field: 'serviceUrl', params: { status: response.status } }
  }
  const declared = Number(response.headers?.get?.('content-length'))
  if (Number.isFinite(declared) && declared > MAX_BOOTSTRAP_BYTES) {
    return { ok: false, code: 'BOOTSTRAP_TOO_LARGE' }
  }
  const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase()
  if (!contentType.includes('json')) return { ok: false, code: 'BOOTSTRAP_CONTENT_TYPE' }
  let buffer
  try {
    buffer = Buffer.from(await response.arrayBuffer())
  } catch {
    return { ok: false, code: 'BOOTSTRAP_NETWORK' }
  }
  if (buffer.length > MAX_BOOTSTRAP_BYTES) return { ok: false, code: 'BOOTSTRAP_TOO_LARGE' }
  let raw
  try {
    raw = JSON.parse(buffer.toString('utf8'))
  } catch {
    return { ok: false, code: 'BOOTSTRAP_INVALID_JSON' }
  }
  const validated = validateBootstrap(raw, { serviceUrl: base.url.href, trustedOrigins })
  if (!validated.ok) return validated
  return { ok: true, config: validated.config, fetchedAt: now().toISOString() }
}

export async function readServerCache(dataDir) {
  try {
    const parsed = JSON.parse(await readFile(resolveBootstrapCacheFile(dataDir), 'utf8'))
    if (!parsed || typeof parsed.serviceUrl !== 'string' || typeof parsed.fetchedAt !== 'string') return null
    if (!parsed.config || typeof parsed.config !== 'object' || !Number.isInteger(parsed.config.revision)) return null
    return parsed
  } catch {
    return null
  }
}

export async function writeServerCache(dataDir, { serviceUrl, config, fetchedAt }) {
  await mkdir(dataDir, { recursive: true })
  const file = resolveBootstrapCacheFile(dataDir)
  const tmp = path.join(dataDir, `.server-cache-${process.pid}-${Date.now()}.tmp`)
  const payload = JSON.stringify({ serviceUrl, fetchedAt, config }, null, 2)
  await writeFile(tmp, payload, { mode: 0o600 })
  await rename(tmp, file)
}

export async function removeServerCache(dataDir) {
  try {
    await unlink(resolveBootstrapCacheFile(dataDir))
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
}

/**
 * Resolve the current server-mode effective configuration. A fresh cache avoids
 * a duplicate fetch after validation; stale or failed reads keep the last good
 * configuration and surface a warning instead of silently falling back to manual.
 */
export async function getServerEffective({
  config,
  dataDir,
  fetchImpl = fetch,
  acceptLanguage = '',
  maxAgeMs = CACHE_MAX_AGE_MS,
  now = () => Date.now(),
}) {
  const cached = await readServerCache(dataDir)
  const cache = cached?.serviceUrl === config.serviceUrl ? cached : null
  const fresh = cache && now() - Date.parse(cache.fetchedAt) < maxAgeMs
  if (fresh) {
    return {
      source: 'server',
      configured: true,
      config: cache.config,
      revision: cache.config.revision,
      fetchedAt: cache.fetchedAt,
      login: { complete: true, missingKeys: [] },
      fromCache: true,
    }
  }
  const fetched = await fetchBootstrap({
    serviceUrl: config.serviceUrl,
    trustedOrigins: config.trustedOrigins,
    acceptLanguage,
    fetchImpl,
  })
  if (fetched.ok) {
    await writeServerCache(dataDir, {
      serviceUrl: config.serviceUrl,
      config: fetched.config,
      fetchedAt: fetched.fetchedAt,
    })
    return {
      source: 'server',
      configured: true,
      config: fetched.config,
      revision: fetched.config.revision,
      fetchedAt: fetched.fetchedAt,
      login: { complete: true, missingKeys: [] },
    }
  }
  if (cache) {
    return {
      source: 'server',
      configured: true,
      config: cache.config,
      revision: cache.config.revision,
      fetchedAt: cache.fetchedAt,
      login: { complete: true, missingKeys: [] },
      stale: true,
      warning: fetched.code,
      warningField: fetched.field,
      warningParams: fetched.params,
    }
  }
  return {
    source: 'server',
    configured: false,
    config: null,
    login: { complete: true, missingKeys: [] },
    error: fetched,
  }
}
