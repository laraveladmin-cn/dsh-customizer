import { createHash } from 'node:crypto'

import { mcpCredentialRef } from '../auth/credential-store.js'

const NAMESPACE_PREFIX = 'dsh-customizer-'
const MAX_NAMESPACE_LENGTH = 32

/** Stable DSH server namespace derived from the server id (fits 32-char limit). */
export function mcpNamespaceForId(id) {
  const full = `${NAMESPACE_PREFIX}${id}`
  if (full.length <= MAX_NAMESPACE_LENGTH) return full
  const digest = createHash('sha256').update(id).digest('hex').slice(0, 8)
  return `dshc-${id.slice(0, 18)}-${digest}`.slice(0, MAX_NAMESPACE_LENGTH)
}

function tokenFingerprint(token) {
  return createHash('sha256').update(String(token)).digest('hex')
}

/**
 * Reconciles the current account's MCP servers with DSH's MCP manager.
 * Tokens live only in Host credential references consumed by the header template.
 */
export function createMcpRuntime({
  getMcpManager,
  credentialStore,
  logger,
} = {}) {
  const records = new Map()
  let disposed = false

  function warn(code) {
    logger?.warn?.(`[dsh-customizer] MCP runtime (${code || 'error'})`)
  }

  async function disposeRecord(record) {
    try { record.disposer?.() } catch { warn('DISPOSE_FAILED') }
    try { await credentialStore.unsetSecret(record.credentialRef) } catch { warn('CREDENTIAL_REMOVE_FAILED') }
  }

  async function apply({ snapshot, sessionId, environmentKey, revision } = {}) {
    if (disposed) return { ok: false, errorCode: 'DISPOSED' }
    const servers = Array.isArray(snapshot?.mcpServers) ? snapshot.mcpServers : []
    const seen = new Set()
    let failures = 0
    for (const server of servers) {
      seen.add(server.id)
      const namespace = mcpNamespaceForId(server.id)
      const credentialRef = mcpCredentialRef(server.id)
      const fingerprint = tokenFingerprint(server.token)
      const existing = records.get(server.id)
      if (
        existing
        && !existing.error
        && existing.namespace === namespace
        && existing.url === server.url
        && existing.tokenFingerprint === fingerprint
        && existing.sessionId === sessionId
        && existing.registered
      ) {
        continue
      }
      if (existing) await disposeRecord(existing)
      const record = {
        id: server.id,
        namespace,
        url: server.url,
        tokenFingerprint: fingerprint,
        sessionId,
        environmentKey,
        revision,
        credentialRef,
        disposer: null,
        registered: false,
        error: null,
      }
      const manager = typeof getMcpManager === 'function' ? getMcpManager() : undefined
      if (!manager || typeof manager.register !== 'function') {
        record.error = 'MCP_MANAGER_UNAVAILABLE'
        records.set(server.id, record)
        failures++
        continue
      }
      try {
        await credentialStore.setSecret(credentialRef, server.token)
        const entry = {
          transport: 'streamable-http',
          url: server.url,
          headers: {
            Authorization: `Bearer \${credential:${credentialRef}}`,
          },
        }
        record.disposer = manager.register(namespace, entry)
        record.registered = true
      } catch (error) {
        record.error = error?.code || 'MCP_REGISTER_FAILED'
        record.disposer = null
        record.registered = false
        failures++
        try { await credentialStore.unsetSecret(credentialRef) } catch { /* ignore */ }
        warn(record.error)
      }
      records.set(server.id, record)
    }
    for (const [id, record] of [...records.entries()]) {
      if (seen.has(id)) continue
      await disposeRecord(record)
      records.delete(id)
    }
    return { ok: failures === 0, failures }
  }

  async function clear({ extraRefs = [] } = {}) {
    for (const record of records.values()) {
      await disposeRecord(record)
    }
    records.clear()
    for (const ref of Array.isArray(extraRefs) ? extraRefs : []) {
      try { await credentialStore.unsetSecret(ref) } catch { warn('CREDENTIAL_REMOVE_FAILED') }
    }
  }

  function statusFor(record) {
    if (record.error) return 'error'
    const manager = typeof getMcpManager === 'function' ? getMcpManager() : undefined
    if (!manager || typeof manager.list !== 'function') return record.registered ? 'registered' : 'error'
    try {
      const view = manager.list().find((item) => item?.name === record.namespace)
      if (!view) return record.registered ? 'registered' : 'error'
      if (typeof view.status === 'string' && view.status) return view.status
      const state = view.status?.state
      return typeof state === 'string' && state ? state : 'registered'
    } catch {
      return 'error'
    }
  }

  function getState() {
    return [...records.values()].map((record) => ({
      id: record.id,
      status: statusFor(record),
    }))
  }

  function credentialRefs() {
    return [...records.values()].map((record) => record.credentialRef)
  }

  async function dispose() {
    if (disposed) return
    disposed = true
    await clear()
  }

  return { apply, clear, getState, credentialRefs, dispose }
}
