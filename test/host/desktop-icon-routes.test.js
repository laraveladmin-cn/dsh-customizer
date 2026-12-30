import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { HttpError } from '../../src/host/http.js'
import { createRoutes } from '../../src/host/routes.js'
import { startRouteServer } from '../helpers/http-route.js'

async function setup(desktopIcon) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-desktop-icon-routes-'))
  const routes = createRoutes({
    service: {},
    desktopIcon,
    dataDir,
    logger: { warn() {} },
  })
  const server = await startRouteServer(routes)
  return {
    server,
    close: async () => {
      await server.close()
      await rm(dataDir, { recursive: true, force: true })
    },
  }
}

test('desktop icon routes expose state and dispatch apply, restore and cancel', async () => {
  const calls = []
  const state = { supported: true, platform: 'darwin', mode: 'default', canApply: true }
  const desktopIcon = {
    async getStatus() { calls.push('status'); return state },
    async apply() { calls.push('apply'); return { ...state, mode: 'pendingApply', pending: { action: 'apply' } } },
    async restore() { calls.push('restore'); return { ...state, mode: 'pendingRestore', pending: { action: 'restore' } } },
    async cancel() { calls.push('cancel'); return { ...state, mode: 'default', pending: null } },
  }
  const ctx = await setup(desktopIcon)
  try {
    const url = `${ctx.server.url}/dsh-customizer/api/desktop-icon`
    const readState = await fetch(url)
    assert.equal(readState.status, 200)
    assert.equal(readState.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await readState.json(), { ok: true, state })

    for (const action of ['apply', 'restore', 'cancel']) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.ok, true)
      assert.equal(action === 'cancel' ? body.state.pending : body.state.pending?.action, action === 'cancel' ? null : action)
    }
    assert.deepEqual(calls, ['status', 'apply', 'restore', 'cancel'])

    const unknown = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'explode' }),
    })
    assert.equal(unknown.status, 400)
    assert.deepEqual(await unknown.json(), { ok: false, error: { code: 'DESKTOP_ICON_UNKNOWN_ACTION' } })

    const wrongMethod = await fetch(url, { method: 'PUT' })
    assert.equal(wrongMethod.status, 405)
    assert.equal(wrongMethod.headers.get('allow'), 'GET, POST')
  } finally {
    await ctx.close()
  }
})

test('desktop icon routes keep Host errors and report unavailability', async () => {
  const failing = {
    async getStatus() { return { supported: true } },
    async apply() { throw new HttpError(409, 'DESKTOP_ICON_ALREADY_PENDING') },
  }
  const ctx = await setup(failing)
  try {
    const url = `${ctx.server.url}/dsh-customizer/api/desktop-icon`
    const conflict = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'apply' }),
    })
    assert.equal(conflict.status, 409)
    assert.deepEqual(await conflict.json(), { ok: false, error: { code: 'DESKTOP_ICON_ALREADY_PENDING' } })
  } finally {
    await ctx.close()
  }
  const missing = await setup(undefined)
  try {
    const response = await fetch(`${missing.server.url}/dsh-customizer/api/desktop-icon`)
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { ok: false, error: { code: 'DESKTOP_ICON_UNAVAILABLE' } })
  } finally {
    await missing.close()
  }
})
