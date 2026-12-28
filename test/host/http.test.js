import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'

import { HttpError, isTrustedRequest, readJson } from '../../src/host/http.js'

test('request fence accepts same-origin loopback and rejects cross-site or non-loopback hosts', () => {
  assert.equal(isTrustedRequest({ headers: { host: '127.0.0.1:53446', origin: 'http://127.0.0.1:53446' } }), true)
  assert.equal(isTrustedRequest({ headers: { host: 'localhost:53446' } }), true)
  assert.equal(isTrustedRequest({ headers: { host: 'example.com', origin: 'http://example.com' } }), false)
  assert.equal(isTrustedRequest({ headers: { host: '127.0.0.1:53446', origin: 'http://evil.example' } }), false)
  assert.equal(isTrustedRequest({ headers: { host: '127.0.0.1:53446', 'sec-fetch-site': 'cross-site' } }), false)
})

function requestOf(text, headers = {}) {
  const req = Readable.from([Buffer.from(text)])
  req.headers = headers
  return req
}

test('JSON body reader rejects invalid JSON and oversized bodies with stable codes', async () => {
  assert.deepEqual(await readJson(requestOf('{"a":1}')), { a: 1 })
  await assert.rejects(readJson(requestOf('[1,2]')), (error) => error instanceof HttpError && error.code === 'INVALID_JSON')
  await assert.rejects(readJson(requestOf('not-json')), (error) => error.code === 'INVALID_JSON')
  await assert.rejects(readJson(requestOf('{"a":1}', { 'content-length': '100' }), 10), (error) => error.status === 413 && error.code === 'BODY_TOO_LARGE')
})
