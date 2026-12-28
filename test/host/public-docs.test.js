import test from 'node:test'
import assert from 'node:assert/strict'

import { getPublicDocs } from '../../src/host/public-docs.js'
import { DOCS_BASE_ENV } from '../../src/shared/public-docs.js'

test('Host exposes one version-pinned public guide URL and hides invalid overrides', () => {
  const meta = { name: '@laraveladmin/dsh-customizer', version: '0.1.1' }
  const docs = getPublicDocs({}, meta)
  assert.equal(docs.url, 'https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md')
  assert.equal(docs.version, '0.1.1')
  assert.equal(docs.error, null)
  const staged = getPublicDocs({ [DOCS_BASE_ENV]: 'https://docs.example.test/customizer' }, meta)
  assert.equal(staged.url, 'https://docs.example.test/customizer/lib/SERVER_AGENT_GUIDE.md')
  const invalid = getPublicDocs({ [DOCS_BASE_ENV]: 'http://127.0.0.1:8080/docs' }, meta)
  assert.equal(invalid.url, null)
  assert.equal(invalid.error, 'DOCS_URL_INVALID')
})
