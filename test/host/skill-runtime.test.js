import test from 'node:test'
import assert from 'node:assert/strict'

import { createSkillRuntime } from '../../src/host/skills/skill-runtime.js'
import { validateEntitlements } from '../../src/shared/entitlements.js'
import { FakeSkills } from '../helpers/account-fakes.js'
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

test('skill runtime exposes validated content/resources through a DSH provider', async () => {
  const skills = new FakeSkills()
  const warnings = []
  const runtime = createSkillRuntime({
    getSkills: () => skills,
    logger: { warn: (line) => warnings.push(line) },
  })
  const snapshot = snapshotWith((raw) => {
    raw.skills[0].whenToUse = { default: '客户跟进时使用' }
  })
  const result = runtime.apply({ snapshot, revision: 1, sessionId: 'sess-1' })
  assert.equal(result.ok, true)
  assert.equal(skills.registrationCalls, 1)
  const provider = skills.provider('dsh-customizer')
  assert.ok(provider)
  const candidates = await provider.list({})
  assert.equal(candidates.length, 1)
  assert.equal(candidates[0].name, 'customer-follow-up')
  assert.equal(candidates[0].description, '客户跟进摘要')
  assert.equal(candidates[0].whenToUse, '客户跟进时使用')
  assert.equal(candidates[0].provider, 'dsh-customizer')
  assert.equal(candidates[0].source, 'custom')
  assert.deepEqual(candidates[0].invocation, { modelInvocable: true, userInvocable: true })
  assert.match(candidates[0].resourceBase.description, /references\/checklist\.md/)
  assert.deepEqual(candidates[0].metadata.resources, [
    { path: 'references/checklist.md', mediaType: 'text/markdown', content: '# 清单\n' },
  ])

  const definition = await provider.get(candidates[0], {})
  assert.equal(definition.name, 'customer-follow-up')
  assert.equal(definition.content, '# 客户跟进\n\n输出摘要。')
  assert.equal(definition.provider, 'dsh-customizer')
  assert.equal(definition.metadata.version, '1.2.0')
  assert.deepEqual(definition.resources, [
    { path: 'references/checklist.md', mediaType: 'text/markdown', content: '# 清单\n' },
  ])
  assert.equal(runtime.getState()[0].version, '1.2.0')
  assert.deepEqual(runtime.getState(), [{ name: 'customer-follow-up', version: '1.2.0' }])
  assert.equal(warnings.length, 0)
})

test('skill runtime invalidates on version/revision changes and hides skills after removal', async () => {
  const skills = new FakeSkills()
  const runtime = createSkillRuntime({ getSkills: () => skills })
  const first = snapshotWith()
  runtime.apply({ snapshot: first, revision: 1, sessionId: 'sess-1' })
  assert.equal(skills.invalidations.length, 1)

  // Same revision/payload is idempotent: no invalidation or re-registration.
  runtime.apply({ snapshot: first, revision: 1, sessionId: 'sess-1' })
  assert.equal(skills.invalidations.length, 1)
  assert.equal(skills.registrationCalls, 1)

  // A higher revision with the same skills still invalidates provider caches.
  runtime.apply({ snapshot: first, revision: 2, sessionId: 'sess-1' })
  assert.equal(skills.invalidations.length, 2)

  const provider = skills.provider('dsh-customizer')
  const oldCandidate = (await provider.list({}))[0]

  const updated = snapshotWith((raw) => {
    raw.skills[0].version = '1.3.0'
    raw.skills[0].content = '# 新内容'
    raw.skills[0].resources = []
  })
  runtime.apply({ snapshot: updated, revision: 3, sessionId: 'sess-1' })
  assert.equal(skills.invalidations.length, 3)
  assert.equal(skills.provider('dsh-customizer'), provider)
  const newCandidate = (await provider.list({}))[0]
  assert.deepEqual(newCandidate.metadata.resources, [])
  const loaded = await provider.get(newCandidate, {})
  assert.equal(loaded.content, '# 新内容')
  // A stale candidate from the old version is not loaded.
  assert.equal(await provider.get(oldCandidate, {}), undefined)

  runtime.apply({
    snapshot: snapshotWith((raw) => {
      raw.skills = []
    }),
    revision: 4,
    sessionId: 'sess-1',
  })
  assert.equal(skills.provider('dsh-customizer'), undefined)
  assert.deepEqual(runtime.getState(), [])

  // Re-adding registers a fresh provider and logout clears it.
  runtime.apply({ snapshot: snapshotWith(), revision: 5, sessionId: 'sess-1' })
  assert.equal(skills.registrationCalls, 2)
  assert.ok(skills.provider('dsh-customizer'))
  runtime.clear()
  assert.equal(skills.provider('dsh-customizer'), undefined)
  assert.deepEqual(runtime.getState(), [])
  await runtime.dispose()
})

test('skill runtime handles a missing skills service without throwing', async () => {
  const runtime = createSkillRuntime({ getSkills: () => undefined })
  const warnings = []
  const withWarnings = createSkillRuntime({
    getSkills: () => undefined,
    logger: { warn: (line) => warnings.push(line) },
  })
  const result = runtime.apply({ snapshot: snapshotWith(), revision: 1, sessionId: 'sess-1' })
  assert.equal(result.ok, true)
  const second = withWarnings.apply({ snapshot: snapshotWith(), revision: 1, sessionId: 'sess-1' })
  assert.equal(second.ok, true)
  assert.deepEqual(runtime.getState(), [{ name: 'customer-follow-up', version: '1.2.0' }])
  runtime.clear()
  withWarnings.clear()
})
