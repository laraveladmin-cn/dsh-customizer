import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DOCS_BASE_ENV,
  DOCS_PLACEHOLDERS,
  expandDocsTemplate,
  isPublicHttpsUrl,
  resolvePublicDocs,
} from '../../src/shared/public-docs.js'

test('public docs use version-pinned HTTPS jsDelivr URLs by default', () => {
  const resolved = resolvePublicDocs({ name: '@laraveladmin/dsh-customizer', version: '1.2.3' })
  assert.equal(resolved.ok, true)
  assert.equal(resolved.urls.guide, 'https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@1.2.3/lib/SERVER_AGENT_GUIDE.md')
  assert.equal(resolved.urls.contract, 'https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@1.2.3/docs/server-api-contract.md')
  assert.equal(resolved.urls.openapi, 'https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@1.2.3/docs/server-api-openapi.yaml')
  for (const url of Object.values(resolved.urls)) assert.equal(isPublicHttpsUrl(url), true)
})

test('docs base can be overridden and rejects HTTP, loopback, credentials and query strings', () => {
  const env = { [DOCS_BASE_ENV]: 'https://docs.example.test/customizer/' }
  const resolved = resolvePublicDocs({ name: 'pkg', version: '0.1.0', env })
  assert.equal(resolved.ok, true)
  assert.equal(resolved.urls.guide, 'https://docs.example.test/customizer/lib/SERVER_AGENT_GUIDE.md')
  for (const bad of [
    'http://docs.example.test/customizer',
    'https://127.0.0.1/customizer',
    'https://user:pass@docs.example.test/customizer',
    'https://docs.example.test/customizer?x=1',
    'not-a-url',
  ]) {
    const result = resolvePublicDocs({ name: 'pkg', version: '0.1.0', env: { [DOCS_BASE_ENV]: bad } })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'DOCS_URL_INVALID')
  }
  assert.equal(isPublicHttpsUrl('https://docs.example.test'), true)
})

test('guide template expansion resolves every public link and leaves no unresolved placeholder', () => {
  const resolved = resolvePublicDocs({ name: 'pkg', version: '0.1.0', env: { [DOCS_BASE_ENV]: 'https://docs.example.test' } })
  const template = [
    'guide ' + DOCS_PLACEHOLDERS.guide,
    'contract ' + DOCS_PLACEHOLDERS.contract,
    'openapi ' + DOCS_PLACEHOLDERS.openapi,
  ].join('\n')
  const text = expandDocsTemplate(template, resolved.urls)
  assert.ok(text.includes(resolved.urls.guide))
  assert.ok(text.includes(resolved.urls.contract))
  assert.ok(text.includes(resolved.urls.openapi))
  assert.ok(!text.includes('{{'))
  assert.throws(() => expandDocsTemplate('{{UNKNOWN_URL}}', resolved.urls), /unresolved placeholder/)
})
