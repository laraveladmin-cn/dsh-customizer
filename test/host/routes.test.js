import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createRoutes } from '../../src/host/routes.js'
import { HttpError } from '../../src/host/http.js'
import { MAX_IMAGE_BYTES } from '../../src/shared/constants.js'
import { rawRequest, startRouteServer } from '../helpers/http-route.js'
import { SERVICE_URL } from '../helpers/fixtures.js'

const PNG_ID = /^asset:([a-f0-9]{64})$/
const DOCS_URL = 'https://docs.example.test/customizer/lib/SERVER_AGENT_GUIDE.md'

async function setup(overrides = {}) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-customizer-routes-'))
  const calls = []
  const service = {
    async getState(language) {
      calls.push(['state', language])
      return { config: { serviceUrl: '' }, effective: { source: 'manual' } }
    },
    async previewBootstrap(input) {
      calls.push(['preview', input])
      return { preview: { config: { revision: 3 }, fetchedAt: '2026-12-28T00:00:00.000Z' } }
    },
    async applyServer(input) {
      calls.push(['applyServer', input])
      return { preview: { config: { revision: 4 } } }
    },
    async applyManual(input) {
      calls.push(['applyManual', input])
      return { login: { complete: false, missingKeys: [] } }
    },
    async removeConfig() {
      calls.push(['remove'])
      return {}
    },
    ...overrides,
  }
  const warnings = []
  const routes = createRoutes({
    service,
    dataDir,
    getDocs: () => ({ url: DOCS_URL, version: '0.1.0' }),
    getAttachments: () => undefined,
    logger: { warn: (line) => warnings.push(line) },
  })
  const server = await startRouteServer(routes)
  return {
    dataDir,
    calls,
    routes,
    server,
    warnings,
    close: async () => {
      await server.close()
      await rm(dataDir, { recursive: true, force: true })
    },
  }
}

async function decode(response) {
  const text = await response.text()
  try {
    return { status: response.status, body: JSON.parse(text), text, headers: response.headers }
  } catch {
    return { status: response.status, body: null, text, headers: response.headers }
  }
}

test('state, docs and method routes return the documented shapes', async () => {
  const ctx = await setup()
  try {
    const state = await fetch(`${ctx.server.url}/dsh-customizer/api/state`, {
      headers: { 'accept-language': 'zh-TW, zh;q=0.8' },
    })
    assert.equal(state.status, 200)
    assert.equal(state.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await state.json(), {
      ok: true,
      config: { serviceUrl: '' },
      effective: { source: 'manual' },
    })
    assert.deepEqual(ctx.calls.at(-1), ['state', 'zh-TW, zh;q=0.8'])

    const wrongMethod = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/state`, { method: 'POST' }))
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.get('allow'), 'GET')
    assert.equal(wrongMethod.body.error.code, 'METHOD_NOT_ALLOWED')
    assert.equal(ctx.calls.length, 1)

    const docs = await fetch(`${ctx.server.url}/dsh-customizer/api/docs`)
    assert.equal(docs.status, 200)
    assert.equal(docs.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.deepEqual(await docs.json(), { ok: true, url: DOCS_URL, version: '0.1.0' })
    const docsMethod = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/docs`, { method: 'POST' }))
    assert.equal(docsMethod.status, 405)
    assert.equal(docsMethod.headers.get('allow'), 'GET')

    const missing = await decode(await fetch(`${ctx.server.url}/dsh-customizer/assets/${'c'.repeat(64)}`))
    assert.equal(missing.status, 404)
    assert.equal(missing.body.error.code, 'ASSET_NOT_FOUND')
    const malformed = await decode(await fetch(`${ctx.server.url}/dsh-customizer/assets/not-an-id`))
    assert.equal(malformed.status, 404)
    assert.equal(malformed.body.error.code, 'ASSET_NOT_FOUND')
    const wrongAssetMethod = await decode(await fetch(`${ctx.server.url}/dsh-customizer/assets/${'c'.repeat(64)}`, { method: 'POST' }))
    assert.equal(wrongAssetMethod.status, 405)
    assert.equal(wrongAssetMethod.headers.get('allow'), 'GET')
  } finally {
    await ctx.close()
  }
})

test('request fence rejects non-loopback Host, cross-site and foreign Origin but accepts loopback', async () => {
  const ctx = await setup()
  try {
    const plain = await rawRequest({ port: ctx.server.port, path: '/dsh-customizer/api/state' })
    assert.equal(plain.status, 200)
    const foreignHost = await rawRequest({
      port: ctx.server.port,
      path: '/dsh-customizer/api/state',
      headers: { host: 'rebound.example' },
    })
    assert.equal(foreignHost.status, 403)
    assert.equal(JSON.parse(foreignHost.body).error.code, 'FORBIDDEN')
    const crossSite = await rawRequest({
      port: ctx.server.port,
      path: '/dsh-customizer/api/state',
      headers: { 'sec-fetch-site': 'cross-site' },
    })
    assert.equal(crossSite.status, 403)
    const foreignOrigin = await rawRequest({
      port: ctx.server.port,
      path: '/dsh-customizer/api/state',
      headers: { origin: 'https://evil.example' },
    })
    assert.equal(foreignOrigin.status, 403)
    const sameOrigin = await fetch(`${ctx.server.url}/dsh-customizer/api/state`, {
      headers: { origin: ctx.server.url },
    })
    assert.equal(sameOrigin.status, 200)
    assert.equal(ctx.calls.filter(([name]) => name === 'state').length, 2)
  } finally {
    await ctx.close()
  }
})

test('bootstrap and config routes pass validated inputs to the service and map HttpError', async () => {
  const ctx = await setup()
  try {
    const preview = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'accept-language': 'en' },
      body: JSON.stringify({ serviceUrl: SERVICE_URL, trustedOrigins: 'https://auth.partner.example' }),
    }))
    assert.equal(preview.status, 200)
    assert.equal(preview.body.preview.config.revision, 3)
    assert.deepEqual(ctx.calls.at(-1), ['preview', {
      serviceUrl: SERVICE_URL,
      trustedOrigins: 'https://auth.partner.example',
      acceptLanguage: 'en',
    }])

    const applyServer = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/config`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'apply-server', serviceUrl: SERVICE_URL }),
    }))
    assert.equal(applyServer.status, 200)
    assert.equal(ctx.calls.at(-1)[0], 'applyServer')
    const applyManual = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/config`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'apply-manual', manual: { branding: { name: { default: '星桥' } } } }),
    }))
    assert.equal(applyManual.status, 200)
    assert.equal(ctx.calls.at(-1)[0], 'applyManual')
    const remove = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/config`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'remove' }),
    }))
    assert.equal(remove.status, 200)
    assert.equal(remove.body.ok, true)
    assert.equal(ctx.calls.at(-1)[0], 'remove')

    const unknown = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/config`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'explode' }),
    }))
    assert.equal(unknown.status, 400)
    assert.equal(unknown.body.error.code, 'UNKNOWN_ACTION')
    const badJson = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    }))
    assert.equal(badJson.status, 400)
    assert.equal(badJson.body.error.code, 'INVALID_JSON')
    const configGet = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/config`))
    assert.equal(configGet.status, 405)
    assert.equal(configGet.headers.get('allow'), 'POST')
  } finally {
    await ctx.close()
  }

  const failing = await setup({
    async previewBootstrap() {
      throw new HttpError(400, 'BOOTSTRAP_HTTP', { field: 'serviceUrl', params: { status: 502 } })
    },
  })
  try {
    const response = await decode(await fetch(`${failing.server.url}/dsh-customizer/api/bootstrap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ serviceUrl: SERVICE_URL }),
    }))
    assert.equal(response.status, 400)
    assert.deepEqual(response.body, {
      ok: false,
      error: { code: 'BOOTSTRAP_HTTP', field: 'serviceUrl', params: { status: 502 } },
    })
  } finally {
    await failing.close()
  }
})

test('asset routes upload, serve, validate and prune through the Host', async () => {
  const ctx = await setup()
  try {
    const png = await readFile(new URL('../fixtures/logo.png', import.meta.url))
    const uploaded = await decode(await fetch(
      `${ctx.server.url}/dsh-customizer/api/assets?kind=logo&name=${encodeURIComponent('../logo.png')}`,
      { method: 'POST', headers: { 'content-type': 'image/png' }, body: png },
    ))
    assert.equal(uploaded.status, 200)
    assert.equal(uploaded.body.ok, true)
    assert.match(uploaded.body.ref, PNG_ID)
    assert.equal(uploaded.body.asset.name, 'logo.png')
    assert.equal(uploaded.body.asset.mime, 'image/png')
    const served = await fetch(`${ctx.server.url}/dsh-customizer/assets/${uploaded.body.ref.slice(6)}`)
    assert.equal(served.status, 200)
    assert.equal(served.headers.get('content-type'), 'image/png')
    assert.equal(served.headers.get('x-content-type-options'), 'nosniff')
    assert.match(served.headers.get('content-security-policy'), /default-src 'none'/)
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), png)

    const wrongKind = await decode(await fetch(
      `${ctx.server.url}/dsh-customizer/api/assets?kind=banner`,
      { method: 'POST', headers: { 'content-type': 'image/png' }, body: png },
    ))
    assert.equal(wrongKind.status, 400)
    assert.equal(wrongKind.body.error.code, 'ASSET_KIND_INVALID')
    const tooLarge = await decode(await fetch(
      `${ctx.server.url}/dsh-customizer/api/assets?kind=logo`,
      { method: 'POST', body: Buffer.alloc(MAX_IMAGE_BYTES + 1) },
    ))
    assert.equal(tooLarge.status, 413)
    assert.equal(tooLarge.body.error.code, 'IMAGE_TOO_LARGE')
    const assetsGet = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/assets`))
    assert.equal(assetsGet.status, 405)
    assert.equal(assetsGet.headers.get('allow'), 'POST')
  } finally {
    await ctx.close()
  }
})

test('unexpected route failures are logged without leaking internal error details', async () => {
  const ctx = await setup({
    async getState() {
      throw new Error('secret local path /Users/private')
    },
  })
  try {
    const response = await decode(await fetch(`${ctx.server.url}/dsh-customizer/api/state`))
    assert.equal(response.status, 500)
    assert.deepEqual(response.body, { ok: false, error: { code: 'INTERNAL_ERROR' } })
    assert.equal(ctx.warnings.length, 1)
    assert.equal(ctx.warnings[0], '[dsh-customizer] route failed (error)')
    assert.ok(!ctx.warnings[0].includes('secret'))
  } finally {
    await ctx.close()
  }
})
