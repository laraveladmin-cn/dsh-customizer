import test from 'node:test'
import assert from 'node:assert/strict'

import { mcpCredentialRef } from '../../src/host/auth/credential-store.js'
import { createCredentialStore } from '../../src/host/auth/credential-store.js'
import {
  createMcpRuntime,
  mcpNamespaceForId,
} from '../../src/host/mcp/mcp-runtime.js'
import { validateEntitlements } from '../../src/shared/entitlements.js'
import { FakeCredentials, FakeMcpManager } from '../helpers/account-fakes.js'
import {
  baseEntitlements,
  SYSTEM_SERVICE_URL,
  SYSTEM_TRUSTED_ORIGINS,
} from '../helpers/entitlements.js'

function snapshotWith(mutate = () => {}) {
  const raw = baseEntitlements()
  mutate(raw)
  const validated = validateEntitlements(raw, {
    serviceUrl: SYSTEM_SERVICE_URL,
    trustedOrigins: SYSTEM_TRUSTED_ORIGINS,
  })
  assert.equal(validated.ok, true)
  return validated.snapshot
}

test('MCP namespaces are stable, id-based and fit the 32-character DSH limit', () => {
  assert.equal(mcpNamespaceForId('system-tools'), 'dsh-customizer-system-tools')
  const longId = 'a'.repeat(32)
  const longNs = mcpNamespaceForId(longId)
  assert.ok(longNs.length <= 32)
  assert.match(longNs, /^[A-Za-z0-9_-]{1,32}$/)
  assert.equal(mcpNamespaceForId(longId), longNs)
  assert.notEqual(mcpNamespaceForId('b'.repeat(32)), longNs)
  assert.equal(mcpCredentialRef('system-tools'), 'DSH_CUSTOMIZER_MCP_SYSTEM_TOOLS')
})

test('MCP runtime registers credential-template entries, keeps unchanged servers and rebuilds on changes', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const manager = new FakeMcpManager()
  const warnings = []
  const runtime = createMcpRuntime({
    getMcpManager: () => manager,
    credentialStore: store,
    logger: { warn: (line) => warnings.push(line) },
  })
  const namespace = 'dsh-customizer-system-tools'
  const ref = mcpCredentialRef('system-tools')

  await runtime.apply({
    snapshot: snapshotWith(),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(manager.registerCalls.length, 1)
  assert.equal(manager.registrations.size, 1)
  const registered = manager.registrations.get(namespace)
  assert.deepEqual(registered.entry, {
    transport: 'streamable-http',
    url: 'https://mcp.example.com/customizer',
    headers: { Authorization: `Bearer \${credential:${ref}}` },
  })
  assert.equal(credentials.getRef(ref), 'mcp-token-1')
  assert.deepEqual(runtime.getState(), [{ id: 'system-tools', status: 'connected' }])

  manager.setStatus(namespace, 'connecting')
  assert.deepEqual(runtime.getState(), [{ id: 'system-tools', status: 'connecting' }])

  // Unchanged server: no rebuild and no credential rewrite.
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 2
      raw.mcpServers[0].displayName = { default: '改名但同一连接' }
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 2,
  })
  assert.equal(manager.registerCalls.length, 1)
  assert.equal(manager.registrations.get(namespace), registered)

  // Token rotation disposes the old registration and registers with the new credential.
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 3
      raw.mcpServers[0].token = 'mcp-token-2'
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 3,
  })
  assert.equal(manager.registerCalls.length, 2)
  assert.equal(registered.disposed, true)
  assert.equal(manager.registrations.get(namespace).disposed, false)
  assert.equal(credentials.getRef(ref), 'mcp-token-2')

  // URL change rebuilds again.
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 4
      raw.mcpServers[0].url = 'https://mcp.example.com/customizer-v2'
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 4,
  })
  assert.equal(manager.registerCalls.length, 3)

  // Authorization family/session change rebuilds even with the same token/url.
  await runtime.apply({
    snapshot: snapshotWith((raw) => { raw.revision = 5 }),
    sessionId: 'sess-2',
    environmentKey: 'env',
    revision: 5,
  })
  assert.equal(manager.registerCalls.length, 4)

  // Removing the server disposes the registration and removes its Host credential.
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 6
      raw.mcpServers = []
    }),
    sessionId: 'sess-2',
    environmentKey: 'env',
    revision: 6,
  })
  assert.equal(manager.registrations.size, 0)
  assert.equal(credentials.getRef(ref), undefined)
  assert.deepEqual(runtime.getState(), [])
  assert.equal(warnings.length, 0)
})

test('MCP runtime isolates registration failures, handles long ids and clears extra refs', async () => {
  const credentials = new FakeCredentials()
  const store = createCredentialStore({ credentials })
  const manager = new FakeMcpManager()
  const warnings = []
  const runtime = createMcpRuntime({
    getMcpManager: () => manager,
    credentialStore: store,
    logger: { warn: (line) => warnings.push(line) },
  })
  const longId = 'server-with-a-very-long-id-name'
  assert.ok(longId.length > 17 && longId.length <= 32)
  const namespace = mcpNamespaceForId(longId)
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.mcpServers[0].id = longId
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 1,
  })
  assert.equal(namespace.length <= 32, true)
  assert.equal(manager.registrations.has(namespace), true)
  const oldRef = mcpCredentialRef(longId)
  assert.equal(credentials.getRef(oldRef), 'mcp-token-1')

  // Switching the server id replaces namespace and credential reference.
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 2
      raw.mcpServers[0].id = 'system-tools'
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 2,
  })
  assert.equal(credentials.getRef(oldRef), undefined)
  assert.equal(manager.registrations.has(namespace), false)
  assert.equal(manager.registrations.has('dsh-customizer-system-tools'), true)

  // Registration failure is retained as an error status and does not throw.
  manager.register = () => { throw new Error('managed externally') }
  await runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.revision = 3
      raw.mcpServers[0].url = 'https://mcp.example.com/fail'
    }),
    sessionId: 'sess-1',
    environmentKey: 'env',
    revision: 3,
  })
  assert.equal(runtime.getState()[0].status, 'error')
  assert.equal(credentials.getRef(mcpCredentialRef('system-tools')), undefined)
  assert.ok(warnings.length >= 1)

  credentials.refs.set('DSH_CUSTOMIZER_EXTRA', 'x')
  await runtime.clear({ extraRefs: ['DSH_CUSTOMIZER_EXTRA'] })
  assert.equal(credentials.getRef('DSH_CUSTOMIZER_EXTRA'), undefined)
  assert.deepEqual(runtime.getState(), [])
  await runtime.dispose()
})
