import test from 'node:test'
import assert from 'node:assert/strict'

import {
  classifyRevision,
  isOpenAiCompletionsModel,
  sanitizeSnapshot,
  validateEntitlements,
  validateResourcePath,
} from '../../src/shared/entitlements.js'
import {
  baseEntitlements,
  SYSTEM_SERVICE_URL,
  SYSTEM_TRUSTED_ORIGINS,
} from '../helpers/entitlements.js'

function validate(raw, extra = {}) {
  return validateEntitlements(raw, {
    serviceUrl: SYSTEM_SERVICE_URL,
    trustedOrigins: SYSTEM_TRUSTED_ORIGINS,
    ...extra,
  })
}

test('a complete entitlement snapshot validates and normalizes', () => {
  const raw = baseEntitlements({ extraTopLevel: 'ignored' })
  raw.user.extra = 'ignored'
  raw.model.extra = 'ignored'
  raw.mcpServers[0].readOnly = true
  const result = validate(raw)
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.revision, 1)
  assert.deepEqual(result.snapshot.user, {
    id: 'u_1001',
    displayName: '王小明',
    contact: 'wang@example.com',
  })
  assert.equal(result.snapshot.model.provider, 'customer-system')
  assert.equal('extra' in result.snapshot.model, false)
  assert.equal('extra' in result.snapshot.user, false)
  assert.equal('readOnly' in result.snapshot.mcpServers[0], false)
  assert.equal(isOpenAiCompletionsModel(result.snapshot.model), true)
  assert.equal(result.snapshot.notices.length, 0)
})

test('model:null, empty arrays and model-less snapshots are valid', () => {
  const empty = validate(baseEntitlements({ model: null, mcpServers: [], skills: [] }))
  assert.equal(empty.ok, true)
  assert.equal(empty.snapshot.model, null)
  assert.deepEqual(empty.snapshot.mcpServers, [])
  assert.equal(validate(baseEntitlements()).ok, true)
})

test('missing or malformed required fields reject the whole snapshot', () => {
  const cases = [
    (raw) => { delete raw.revision },
    (raw) => { raw.revision = 0 },
    (raw) => { raw.revision = '1' },
    (raw) => { delete raw.user },
    (raw) => { raw.user.id = '' },
    (raw) => { raw.user.displayName = '' },
    (raw) => { delete raw.model },
    (raw) => { raw.model = undefined },
    (raw) => { delete raw.mcpServers },
    (raw) => { delete raw.skills },
    (raw) => { raw.mcpServers = null },
    (raw) => { raw.skills = {} },
  ]
  for (const mutate of cases) {
    const raw = baseEntitlements()
    mutate(raw)
    const result = validate(raw)
    assert.equal(result.ok, false, `expected failure for ${JSON.stringify(raw).slice(0, 80)}`)
  }
  assert.equal(validate('not an object').ok, false)
})

test('model validation enforces provider, protocol, defaultModel, model list and URL safety', () => {
  const cases = [
    (raw) => { raw.model.provider = 'Bad Provider' },
    (raw) => { raw.model.protocol = '' },
    (raw) => { raw.model.token = '' },
    (raw) => { raw.model.baseUrl = 'http://model.example.com/v1' },
    (raw) => { raw.model.baseUrl = 'https://user:pass@model.example.com/v1' },
    (raw) => { raw.model.baseUrl = 'https://api.example.com/v1?tenant=a' },
    (raw) => { raw.model.baseUrl = 'https://api.example.com/v1#fragment' },
    (raw) => { raw.model.defaultModel = 'missing' },
    (raw) => { raw.model.models = [] },
    (raw) => { raw.model.models = Array.from({ length: 101 }, (_, i) => ({ id: `m-${i}` })) },
    (raw) => { raw.model.models.push({ id: 'system-chat' }) },
    (raw) => { raw.model.models[0].contextWindow = 0 },
    (raw) => { raw.model.models[0].maxTokens = -1 },
    (raw) => { raw.model.expiresAt = '2030-01-25T00:00:00+08:00' },
    (raw) => { raw.model.displayName = { default: '' } },
  ]
  for (const mutate of cases) {
    const raw = baseEntitlements()
    mutate(raw)
    assert.equal(validate(raw).ok, false)
  }
  const unknownProtocol = baseEntitlements()
  unknownProtocol.model.protocol = 'future-protocol'
  const result = validate(unknownProtocol)
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.model.protocol, 'future-protocol')
  assert.equal(isOpenAiCompletionsModel(result.snapshot.model), false)
  assert.equal(validate(baseEntitlements(), { manual: true }).ok, true)

  // Official provider APIs are cross-origin by design; the authenticated CRM
  // response is the trust authority, so no trustedOrigins entry is required.
  const official = baseEntitlements()
  official.model.baseUrl = 'https://api.deepseek.com/v1'
  const officialResult = validate(official, { serviceUrl: SYSTEM_SERVICE_URL, trustedOrigins: SYSTEM_TRUSTED_ORIGINS })
  assert.equal(officialResult.ok, true)
  assert.equal(officialResult.snapshot.model.baseUrl, 'https://api.deepseek.com/v1')

  const manualBad = baseEntitlements()
  manualBad.model.baseUrl = 'http://10.0.0.1/v1'
  assert.equal(validate(manualBad, { manual: true }).ok, false)
})

test('MCP server validation enforces ids, URLs, tokens, expiry and limits', () => {
  const cases = [
    (raw) => { raw.mcpServers = Array.from({ length: 9 }, (_, i) => ({ ...raw.mcpServers[0], id: `srv-${i}` })) },
    (raw) => { raw.mcpServers[0].id = 'Bad_Id' },
    (raw) => { raw.mcpServers.push({ ...raw.mcpServers[0] }) },
    (raw) => { raw.mcpServers[0].url = 'https://untrusted.example/mcp' },
    (raw) => { raw.mcpServers[0].token = '' },
    (raw) => { delete raw.mcpServers[0].expiresAt },
    (raw) => { raw.mcpServers[0].expiresAt = 'not-a-date' },
  ]
  for (const mutate of cases) {
    const raw = baseEntitlements()
    mutate(raw)
    assert.equal(validate(raw).ok, false)
  }
})

test('skill resources and notices follow contract limits and path rules', () => {
  assert.equal(validateResourcePath('references/checklist.md').ok, true)
  for (const bad of ['', '/absolute', '../escape', 'a/../b', 'a//b', 'a\\b', 'a/./b', 'x'.repeat(257)]) {
    assert.equal(validateResourcePath(bad).ok, false, bad)
  }
  const cases = [
    (raw) => { raw.skills[0].name = 'Bad_Name' },
    (raw) => { raw.skills[0].name = 'a'.repeat(65) },
    (raw) => { raw.skills[0].version = '1.2' },
    (raw) => { raw.skills[0].description = { default: '' } },
    (raw) => { raw.skills[0].content = '' },
    (raw) => { raw.skills[0].content = 'x'.repeat(262145) },
    (raw) => { raw.skills[0].resources[0].path = '../secret' },
    (raw) => { raw.skills[0].resources.push({ ...raw.skills[0].resources[0] }) },
    (raw) => { raw.skills[0].resources[0].mediaType = '' },
    (raw) => { raw.skills[0].resources[0].content = 'x'.repeat(262145) },
    (raw) => { raw.skills = Array.from({ length: 51 }, (_, i) => ({ ...raw.skills[0], name: `skill-${i}` })) },
    (raw) => { raw.skills.push({ ...raw.skills[0] }) },
    (raw) => { raw.notices = [{ code: 'bad-code', severity: 'info', message: { default: 'x' } }] },
    (raw) => { raw.notices = [{ code: 'OK', severity: 'fatal', message: { default: 'x' } }] },
    (raw) => { raw.notices = [{ code: 'OK', severity: 'info', message: { default: '' } }] },
    (raw) => { raw.notices = Array.from({ length: 21 }, () => ({ code: 'OK', severity: 'info', message: { default: 'x' } })) },
  ]
  for (const mutate of cases) {
    const raw = baseEntitlements()
    mutate(raw)
    assert.equal(validate(raw).ok, false)
  }
  const withNotice = baseEntitlements({
    notices: [{ code: 'MODEL_DISABLED', severity: 'warning', message: { default: '模型不可用' } }],
  })
  assert.equal(validate(withNotice).ok, true)
})

test('sanitizeSnapshot strips tokens and classifyRevision is monotonic', () => {
  const validated = validate(baseEntitlements())
  const clean = sanitizeSnapshot(validated.snapshot)
  assert.equal('token' in clean.model, false)
  assert.equal('token' in clean.mcpServers[0], false)
  assert.equal(JSON.stringify(clean).includes('model-token-1'), false)
  assert.equal(JSON.stringify(clean).includes('mcp-token-1'), false)
  assert.equal(clean.revision, 1)
  assert.equal(classifyRevision(null, 1), 'initial')
  assert.equal(classifyRevision(2, 2), 'same')
  assert.equal(classifyRevision(2, 1), 'stale')
  assert.equal(classifyRevision(2, 3), 'newer')
})
