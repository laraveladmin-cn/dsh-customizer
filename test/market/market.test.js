import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SUPPORTED_LOCALES } from '../../src/shared/constants.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('market index is a complete localized format-1 descriptor for this package version', async () => {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  const index = JSON.parse(await readFile(path.join(root, 'market/index.json'), 'utf8'))
  const plugin = index.plugins?.[0]
  assert.equal(index.format, 1)
  assert.equal(plugin.name, pkg.name)
  assert.equal(plugin.versions[0].version, pkg.version)
  assert.equal(plugin.versions[0].source.type, 'npm')
  assert.equal(plugin.versions[0].engines.dsh, pkg.engines.dsh)
  assert.match(plugin.icon, /^https:\/\/fastly\.jsdelivr\.net\/npm\/@laraveladmin\/dsh-customizer\/icon\.svg$/)
  assert.equal(plugin.homepage, pkg.homepage)
  assert.equal(plugin.repository.url, pkg.repository.url.replace(/^git\+/, ''))
  const languageKeys = SUPPORTED_LOCALES.map((locale) => locale.toLowerCase())
  assert.deepEqual(Object.keys(plugin.title).sort(), languageKeys.sort())
  assert.deepEqual(Object.keys(plugin.description).sort(), languageKeys.sort())
  for (const language of languageKeys) {
    assert.ok(plugin.title[language].trim())
    assert.ok(plugin.description[language].trim())
  }
  assert.ok(pkg.keywords.includes('dsh-plugin'))
  assert.ok(plugin.metadata.keywords.includes('customization'))
})
