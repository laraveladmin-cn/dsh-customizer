import { createServer, request as httpRequest } from 'node:http'

function findRoute(routes, pathname) {
  return routes.find((route) => (
    route.kind === 'exact'
      ? route.path === pathname
      : pathname === route.path || pathname.startsWith(`${route.path}/`)
  ))
}

/** Serve the plugin route handlers on a real loopback HTTP server for wire-level tests. */
export async function startRouteServer(routes) {
  const server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    const route = findRoute(routes, url.pathname)
    if (!route) {
      res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ ok: false, error: { code: 'NOT_FOUND' } }))
      return
    }
    Promise.resolve(route.handler(req, res)).catch(() => {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  return {
    port,
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    }),
  }
}

/** Raw request helper for headers fetch refuses to override, such as Host. */
export function rawRequest({ port, path = '/', method = 'GET', headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : Buffer.from(body)
    const request = httpRequest({
      host: '127.0.0.1',
      port,
      path,
      method,
      headers: {
        ...headers,
        ...(payload ? { 'content-length': payload.length } : {}),
      },
    }, (response) => {
      const chunks = []
      response.on('data', (chunk) => chunks.push(chunk))
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }))
    })
    request.once('error', reject)
    if (payload) request.write(payload)
    request.end()
  })
}
