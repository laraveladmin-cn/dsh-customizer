import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createConfigService } from '../../src/host/config-service.js'
import { resolveBootstrapCacheFile } from '../../src/host/paths.js'
import { baseBootstrap, jsonResponse, manualWithBrand, SERVICE_URL, TRUSTED_ORIGIN } from '../helpers/fixtures.js'

async function setup(fetchImpl = async () => jsonResponse(baseBootstrap())) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-customizer-test-'))
  let stored = { serviceUrl: '', trustedOrigins: [], manual: {} }
  let edits = 0
  const editor = {
    async edit(_entry, mutate) {
      stored = mutate(structuredClone(stored))
      edits += 1
    },
  }
  const service = createConfigService({
    configEditor: editor,
    entry: { id: 'dsh-customizer' },
    getRawConfig: () => stored,
    dataDir,
    fetchImpl,
    logger: { warn() {} },
  })
  return {
    dataDir,
    service,
    getStored: () => stored,
    edits: () => edits,
    cleanup: () => rm(dataDir, { recursive: true, force: true }),
  }
}

test('state starts unconfigured in manual source and manual save persists brand-only config', async () => {
  const ctx = await setup()
  try {
    const initial = await ctx.service.getState()
    assert.equal(initial.config.serviceUrl, '')
    assert.equal(initial.effective.source, 'manual')
    assert.equal(initial.effective.configured, false)
    assert.equal(initial.effective.error, undefined)
    const manual = manualWithBrand()
    await ctx.service.applyManual({ manual })
    assert.equal(ctx.getStored().serviceUrl, '')
    assert.equal(ctx.getStored().manual.branding.name.default, '星桥')
    const state = await ctx.service.getState()
    assert.equal(state.effective.configured, true)
    assert.equal(state.effective.config.branding.name.default, '星桥')
    assert.equal(state.effective.login.complete, false)
    assert.equal(state.effective.login.missingKeys.length, 6)
    assert.equal(ctx.edits(), 1)
    assert.equal(state.effective.config.ui.accountEntry, 'dsh')
  } finally {
    await ctx.cleanup()
  }
})

test('manual save rejects custom account entry when login configuration is incomplete', async () => {
  const ctx = await setup()
  try {
    const manual = manualWithBrand()
    manual.ui.accountEntry = 'custom'
    await assert.rejects(ctx.service.applyManual({ manual }), (error) => {
      assert.equal(error.code, 'VALIDATION_FAILED')
      assert.equal(error.extra.fieldErrors['ui.accountEntry'], 'ACCOUNT_ENTRY_LOGIN_REQUIRED')
      return true
    })
    assert.equal(ctx.edits(), 0)
  } finally {
    await ctx.cleanup()
  }
})

test('manual save rejects validation errors and missing managed assets without editing', async () => {
  const ctx = await setup()
  try {
    await assert.rejects(ctx.service.applyManual({ manual: {} }), (error) => {
      assert.equal(error.code, 'VALIDATION_FAILED')
      assert.equal(error.extra.fieldErrors['branding.name'], 'BRAND_REQUIRED')
      return true
    })
    const missing = manualWithBrand()
    missing.branding.logo.light = `asset:${'b'.repeat(64)}`
    await assert.rejects(ctx.service.applyManual({ manual: missing }), (error) => {
      assert.equal(error.code, 'VALIDATION_FAILED')
      assert.equal(error.extra.fieldErrors['branding.logo.light'], 'ASSET_NOT_FOUND')
      return true
    })
    assert.equal(ctx.edits(), 0)
  } finally {
    await ctx.cleanup()
  }
})

test('bootstrap preview does not write configuration or cache; failures are explicit', async () => {
  let fetches = 0
  const ctx = await setup(async () => {
    fetches += 1
    return jsonResponse(baseBootstrap())
  })
  try {
    const preview = await ctx.service.previewBootstrap({ serviceUrl: SERVICE_URL, trustedOrigins: '' })
    assert.equal(preview.preview.config.revision, 12)
    assert.equal(fetches, 1)
    assert.equal(ctx.edits(), 0)
    await assert.rejects(ctx.service.previewBootstrap({ serviceUrl: 'not-a-url' }), (error) => {
      assert.equal(error.code, 'SERVICE_URL_INVALID')
      return true
    })
  } finally {
    await ctx.cleanup()
  }
  const bad = await setup(async () => jsonResponse(baseBootstrap({ contractVersion: '2.0' })))
  try {
    await assert.rejects(bad.service.previewBootstrap({ serviceUrl: SERVICE_URL }), (error) => {
      assert.equal(error.code, 'CONTRACT_VERSION_UNSUPPORTED')
      return true
    })
    assert.equal(bad.edits(), 0)
  } finally {
    await bad.cleanup()
  }
})

test('apply-server validates endpoints, persists serviceUrl, caches bootstrap and serves state from cache', async () => {
  let fetches = 0
  const ctx = await setup(async () => {
    fetches += 1
    return jsonResponse(baseBootstrap())
  })
  try {
    const result = await ctx.service.applyServer({ serviceUrl: SERVICE_URL, trustedOrigins: '' })
    assert.equal(result.preview.config.revision, 12)
    assert.equal(ctx.getStored().serviceUrl, SERVICE_URL)
    assert.equal(ctx.edits(), 1)
    await stat(resolveBootstrapCacheFile(ctx.dataDir))
    const state = await ctx.service.getState()
    assert.equal(state.effective.source, 'server')
    assert.equal(state.effective.configured, true)
    assert.equal(state.effective.config.revision, 12)
    assert.equal(fetches, 1)
  } finally {
    await ctx.cleanup()
  }
})

test('server apply rejects untrusted endpoints and does not save or cache', async () => {
  const config = baseBootstrap()
  config.auth.tokenUrl = 'https://evil.example/token'
  const ctx = await setup(async () => jsonResponse(config))
  try {
    await assert.rejects(ctx.service.applyServer({ serviceUrl: SERVICE_URL }), (error) => {
      assert.equal(error.code, 'UNTRUSTED_ORIGIN')
      assert.equal(error.extra.field, 'auth.tokenUrl')
      return true
    })
    assert.equal(ctx.edits(), 0)
    await assert.rejects(stat(resolveBootstrapCacheFile(ctx.dataDir)))
  } finally {
    await ctx.cleanup()
  }
})

test('trustedOrigins allows a cross-origin endpoint and switching to manual clears server cache', async () => {
  const config = baseBootstrap()
  config.auth.tokenUrl = `${TRUSTED_ORIGIN}/oauth/token`
  const ctx = await setup(async () => jsonResponse(config))
  try {
    await ctx.service.applyServer({
      serviceUrl: SERVICE_URL,
      trustedOrigins: `https://auth.partner.example`,
    })
    assert.deepEqual(ctx.getStored().trustedOrigins, [TRUSTED_ORIGIN])
    await ctx.service.applyManual({ manual: manualWithBrand() })
    assert.equal(ctx.getStored().serviceUrl, '')
    await assert.rejects(stat(resolveBootstrapCacheFile(ctx.dataDir)))
    const state = await ctx.service.getState()
    assert.equal(state.effective.source, 'manual')
  } finally {
    await ctx.cleanup()
  }
})

test('remove clears both sources and cleanup operations; missing config editor returns explicit error', async () => {
  const ctx = await setup()
  try {
    await ctx.service.applyManual({ manual: manualWithBrand() })
    await ctx.service.removeConfig()
    assert.equal(ctx.getStored().serviceUrl, '')
    assert.deepEqual(ctx.getStored().trustedOrigins, [])
    assert.equal(ctx.getStored().manual.branding.name.default, '')
  } finally {
    await ctx.cleanup()
  }
  const service = createConfigService({
    configEditor: undefined,
    entry: undefined,
    getRawConfig: () => ({}),
    dataDir: '/tmp/unused',
    logger: { warn() {} },
  })
  await assert.rejects(service.applyManual({ manual: manualWithBrand() }), (error) => {
    assert.equal(error.code, 'CONFIG_EDITOR_UNAVAILABLE')
    return true
  })
})
