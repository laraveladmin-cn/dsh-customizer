/** Fake DSH services and HTTP helpers for Host runtime tests. */

export class FakeCredentials {
  constructor() {
    this.records = new Map()
    this.refs = new Map()
    this.ops = Promise.resolve()
  }

  enqueue(operation) {
    const run = this.ops.then(operation)
    this.ops = run.then(() => undefined, () => undefined)
    return run
  }

  async readRecord(key) {
    await this.ops
    return this.records.get(key)
  }

  async modifyRecord(key, mutate) {
    return this.enqueue(async () => {
      const current = this.records.get(key)
      const next = await mutate(current)
      if (next !== undefined) this.records.set(key, next)
      return next === undefined ? current : next
    })
  }

  async deleteRecord(key) {
    return this.enqueue(async () => {
      this.records.delete(key)
    })
  }

  async set(ref, value) {
    this.refs.set(ref, value)
  }

  async unset(ref) {
    this.refs.delete(ref)
  }

  getRecord(key) {
    return this.records.get(key)
  }

  getRecordPayload(key) {
    return this.records.get(key)?.payload
  }

  getRef(ref) {
    return this.refs.get(ref)
  }
}

export class FakeLlm {
  constructor() {
    this.adapters = new Map()
    this.registerCalls = []
  }

  registerAdapter(providers, adapter) {
    const handle = () => {
      for (const provider of [...owned]) {
        if (this.adapters.get(provider) === adapter) this.adapters.delete(provider)
      }
      owned.clear()
      released = true
    }
    let released = false
    const owned = new Set()
    for (const provider of providers) {
      if (this.adapters.has(provider)) {
        throw Object.assign(new Error('duplicate adapter'), { code: 'DUPLICATE_ADAPTER' })
      }
    }
    for (const provider of providers) {
      this.adapters.set(provider, adapter)
      owned.add(provider)
    }
    this.registerCalls.push({ providers: [...providers], adapter })
    handle.replace = (next) => {
      if (released) throw Object.assign(new Error('disposed'), { code: 'REGISTRATION_DISPOSED' })
      for (const provider of owned) {
        if (this.adapters.get(provider) === adapter) this.adapters.delete(provider)
      }
      owned.clear()
      for (const provider of next) {
        if (this.adapters.has(provider)) {
          throw Object.assign(new Error('duplicate adapter'), { code: 'DUPLICATE_ADAPTER' })
        }
        this.adapters.set(provider, adapter)
        owned.add(provider)
      }
    }
    return handle
  }

  adapterFor(provider) {
    return this.adapters.get(provider)
  }

  providers() {
    return [...this.adapters.keys()]
  }
}

export class FakeDefaultModel {
  constructor(initial = { provider: 'deepseek', model: 'native-model' }) {
    this.selection = { ...initial }
    this.saves = []
  }

  currentSelection() {
    return { ...this.selection }
  }

  async saveSelection(next) {
    this.saves.push({ ...next })
    this.selection = { ...next }
  }
}

export class FakeMcpManager {
  constructor() {
    this.registrations = new Map()
    this.statuses = new Map()
    this.registerCalls = []
  }

  register(name, entry) {
    if (this.registrations.has(name)) throw new Error('duplicate MCP server')
    const record = { entry, disposed: false }
    this.registrations.set(name, record)
    this.registerCalls.push({ name, entry })
    return () => {
      if (record.disposed) return
      record.disposed = true
      if (this.registrations.get(name) === record) this.registrations.delete(name)
    }
  }

  list() {
    return [...this.registrations.entries()].map(([name]) => ({
      name,
      configured: true,
      status: { state: this.statuses.get(name) || 'connected' },
    }))
  }

  setStatus(name, state) {
    this.statuses.set(name, state)
  }
}

export class FakeSkills {
  constructor() {
    this.providers = new Map()
    this.controls = new Map()
    this.invalidations = []
    this.registrationCalls = 0
  }

  registerProvider(create) {
    const lifetime = new AbortController()
    let record = null
    const control = {
      signal: lifetime.signal,
      invalidate: () => {
        if (record && this.providers.get(record.provider.name) === record) {
          this.invalidations.push(record.provider.name)
        }
      },
    }
    const provider = create(control)
    record = { provider, control }
    this.providers.set(provider.name, record)
    this.registrationCalls++
    return () => {
      if (this.providers.get(provider.name) === record) this.providers.delete(provider.name)
      lifetime.abort()
    }
  }

  provider(name) {
    return this.providers.get(name)?.provider
  }
}

export function createFakeWebRequests() {
  const listeners = new Set()
  return {
    listeners,
    onWebRequest(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async emit(req) {
      let response = null
      for (const listener of [...listeners]) {
        let nextCalled = false
        await listener(req, makeResponse((res) => { response = res }), async () => { nextCalled = true })
        if (!nextCalled) return response
      }
      return response
    },
  }
}

export function makeResponse(onReady) {
  let resolveReady
  const ready = new Promise((resolve) => { resolveReady = resolve })
  const res = {
    status: null,
    headers: {},
    body: '',
    ready,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value },
    writeHead(status, headers = {}) {
      this.status = status
      for (const [key, value] of Object.entries(headers)) this.headers[key.toLowerCase()] = value
    },
    end(body = '') {
      this.body = typeof body === 'string' ? body : Buffer.from(body).toString('utf8')
      this.writableEnded = true
      resolveReady(this)
      onReady?.(this)
    },
  }
  return res
}

export function makeRequest({ url = '/', method = 'GET', headers = {} } = {}) {
  return {
    url,
    method,
    headers: { host: '127.0.0.1:51040', ...headers },
  }
}

/** Minimal in-memory sliding-window HTTP server helper using node:http. */
export async function startTestHttpServer(handler) {
  const { createServer } = await import('node:http')
  const requests = []
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString('utf8')
    const record = { method: req.method, url: req.url, headers: req.headers, body }
    requests.push(record)
    try {
      await handler(record, req, res)
    } catch {
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'test', retryable: true } }))
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  }
}

export function jsonHeaders(extra = {}) {
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...extra,
  }
}
