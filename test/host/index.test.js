import test from 'node:test'
import assert from 'node:assert/strict'

import { apply } from '../../src/host/index.js'
import { startRouteServer } from '../helpers/http-route.js'
import {
  FakeCredentials,
  FakeDefaultModel,
  FakeLlm,
  FakeMcpManager,
  FakeSkills,
} from '../helpers/account-fakes.js'

function createFakeContext(services) {
  const registeredRoutes = []
  const effects = []
  const injectedDeps = []
  const scope = {
    ...services,
    webServer: {
      getOrigin: () => 'http://127.0.0.1:51040',
      register(route) {
        registeredRoutes.push(route)
        return () => {}
      },
    },
    configEditor: { edit: async () => {} },
    get(name) { return services[name] },
    effect(factory) {
      const disposer = factory()
      effects.push(disposer)
      return () => {}
    },
    on() { return () => {} },
  }
  return {
    routes: registeredRoutes,
    effects,
    injectedDeps,
    ctx: {
      fiber: { entry: { id: 'dsh-customizer' } },
      logger: { warn() {} },
      get(name) { return name === 'attachments' ? undefined : services[name] },
      inject(deps, callback) {
        injectedDeps.push(deps)
        callback(scope)
      },
    },
  }
}

test('Host entry registers config and account routes and disposes account state', async () => {
  const credentials = new FakeCredentials()
  const services = {
    credentials,
    llm: new FakeLlm(),
    mcpManager: new FakeMcpManager(),
    skills: new FakeSkills(),
    agentDefaultModel: new FakeDefaultModel(),
  }
  const fake = createFakeContext(services)
  apply(fake.ctx, { serviceUrl: '', trustedOrigins: [], manual: {} })
  assert.deepEqual(fake.injectedDeps[0], ['credentials', 'webServer', 'configEditor'])
  const paths = fake.routes.map((route) => route.path)
  for (const path of [
    '/dsh-customizer/api/state',
    '/dsh-customizer/api/docs',
    '/dsh-customizer/api/desktop-icon',
    '/dsh-customizer/api/account/state',
    '/dsh-customizer/api/account/start',
    '/dsh-customizer/api/account/cancel',
    '/dsh-customizer/api/account/logout',
    '/dsh-customizer/api/account/sync',
  ]) {
    assert.ok(paths.includes(path), path)
  }
  const accountRoutes = fake.routes.filter((route) => route.path.includes('/account/'))
  for (const route of accountRoutes) assert.equal(route.auth, 'required')

  const server = await startRouteServer(fake.routes)
  try {
    const response = await fetch(`${server.url}/dsh-customizer/api/account/state`)
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.ok, true)
    assert.equal(body.state.phase, 'signed-out')
    assert.deepEqual(body.state.account, null)
    assert.deepEqual(body.state.mcpServers, [])
    assert.deepEqual(body.state.skills, [])
    assert.equal(JSON.stringify(body).includes('access'), false)
  } finally {
    await server.close()
    const disposers = fake.effects.filter((effect) => typeof effect === 'function')
    for (const disposer of disposers) {
      const result = disposer()
      if (result && typeof result.then === 'function') await result
    }
  }
})

test('Host entry stays inert without inject support', () => {
  apply({}, {})
  assert.ok(true)
})
