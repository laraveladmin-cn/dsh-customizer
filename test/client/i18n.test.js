import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { localeDefinitions, localeDicts, supportedLocales } from '../../src/client/i18n/index.js'
import { SUPPORTED_LOCALES } from '../../src/shared/constants.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')

async function jsFiles(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await jsFiles(full))
    else if (/\.(?:js|jsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

const placeholders = (text) => [...text.matchAll(/\{[A-Za-z_][A-Za-z0-9_]*\}/g)].map((match) => match[0]).sort()

test('all 19 locale dictionaries have identical keys, placeholders and non-empty values', () => {
  assert.deepEqual(supportedLocales, SUPPORTED_LOCALES)
  assert.equal(SUPPORTED_LOCALES.length, 19)
  const zhDict = localeDicts.zh
  const expected = Object.keys(zhDict).sort()
  assert.ok(expected.includes('page.tabs.server'))
  assert.ok(expected.includes('server.docsTitle'))
  assert.ok(expected.includes('button.copyDocsUrl'))
  assert.ok(expected.includes('button.openDocs'))
  assert.ok(expected.includes('support.entry'))
  assert.ok(!expected.includes('button.copyPrompt'))
  assert.ok(!expected.includes('button.copyPaths'))
  for (const locale of SUPPORTED_LOCALES) {
    const dict = localeDicts[locale]
    assert.ok(dict, `missing dictionary for ${locale}`)
    assert.deepEqual(Object.keys(dict).sort(), expected, `key mismatch for ${locale}`)
    for (const [key, value] of Object.entries(dict)) {
      assert.equal(typeof value, 'string', `${locale}:${key}`)
      assert.ok(value.trim().length > 0, `${locale}:${key}`)
      assert.deepEqual(placeholders(value), placeholders(zhDict[key]), `placeholder mismatch for ${locale}:${key}`)
    }
  }
  assert.equal(localeDicts['zh-TW'], localeDicts['zh-Hant'])
})

test('all interface languages are declared for the shared DSH language menu', () => {
  assert.deepEqual(localeDefinitions.map((definition) => definition.id), SUPPORTED_LOCALES)
  for (const definition of localeDefinitions) {
    assert.ok(definition.label.trim().length > 0)
    if (definition.builtin) {
      assert.ok(['zh', 'en', 'de', 'es', 'fr', 'ja', 'pt', 'ru'].includes(definition.id))
    } else {
      assert.ok(definition.fallback === 'zh' || definition.fallback === 'en')
    }
  }
})

test('old prompt/path copy strings are gone from Client source and dictionaries', async () => {
  const oldKeys = ['button.copyPrompt', 'button.copyPaths', 'server.docsPreview']
  for (const locale of SUPPORTED_LOCALES) {
    for (const key of oldKeys) assert.equal(localeDicts[locale][key], undefined)
  }
  for (const file of await jsFiles(path.join(root, 'src/client'))) {
    const source = await readFile(file, 'utf8')
    for (const key of oldKeys) assert.ok(!source.includes(key), `${path.relative(root, file)} still mentions ${key}`)
  }
})

test('new docs and support strings exist in every dictionary', () => {
  const expected = Object.keys(localeDicts.zh).sort()
  assert.ok(expected.length > 150)
  for (const locale of SUPPORTED_LOCALES) {
    const dict = localeDicts[locale]
    assert.ok(dict['server.docsIntro'].length > 10)
    assert.ok(dict['support.title'].length > 0)
  }
})

test('every literal Client translation key exists in all dictionaries', async () => {
  const keys = new Set(Object.keys(localeDicts.zh))
  const referenced = new Map()
  for (const file of await jsFiles(path.join(root, 'src/client'))) {
    const source = await readFile(file, 'utf8')
    const names = []
    for (const match of source.matchAll(/\bt\(\s*['"]([A-Za-z0-9_.-]+)['"]/g)) names.push(match[1])
    for (const match of source.matchAll(/['"]([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+)['"]/g)) {
      if (/^(?:page|server|manual|login|summary|button|common|support)\./.test(match[1])) names.push(match[1])
    }
    for (const name of names) {
      if (!referenced.has(name)) referenced.set(name, path.relative(root, file))
    }
  }
  const missing = [...referenced].filter(([key]) => !keys.has(key))
  assert.deepEqual(missing, [])
  assert.ok(referenced.has('server.docsTitle'))
  assert.ok(referenced.has('support.entry'))
  assert.ok(referenced.has('manual.loginMissing'))
})

test('every stable error and API code emitted by Host/shared code has a translation', async () => {
  const keys = new Set(Object.keys(localeDicts.zh))
  const nonCodes = new Set([
    'ENOENT', 'GET', 'POST', 'RIFF', 'VP8L', 'VP8X', 'WEBP', 'S256',
    'IHDR', 'IDAT', 'IEND', 'PLTE',
    'IMAGE_URL', 'SERVICE_URL', 'TRUSTED_ORIGIN', 'URL',
    'DOCS_URL_INVALID', 'DSH_CUSTOMIZER_DOCS_BASE_URL',
  ])
  const found = new Set([
    'SERVICE_URL_REQUIRED', 'SERVICE_URL_INVALID', 'SERVICE_URL_HTTPS_REQUIRED',
    'SERVICE_URL_CREDENTIALS', 'SERVICE_URL_QUERY', 'SERVICE_URL_FRAGMENT',
    'URL_REQUIRED', 'URL_INVALID', 'URL_HTTPS_REQUIRED', 'URL_CREDENTIALS',
    'URL_QUERY', 'URL_FRAGMENT', 'URL_ORIGIN_ONLY',
    'IMAGE_URL_INVALID', 'IMAGE_URL_HTTPS_REQUIRED', 'IMAGE_URL_CREDENTIALS',
    'HTTP_404', 'HTTP_500',
  ])
  for (const dir of ['src/shared', 'src/host']) {
    for (const file of await jsFiles(path.join(root, dir))) {
      const source = await readFile(file, 'utf8')
      for (const match of source.matchAll(/['"]([A-Z][A-Z0-9_]{2,})['"]/g)) {
        if (!nonCodes.has(match[1])) found.add(match[1])
      }
    }
  }
  const missing = [...found].filter((code) => !keys.has(code)).sort()
  assert.deepEqual(missing, [])
  assert.ok(found.has('CONFIG_SAVE_FAILED'))
  assert.ok(found.has('MANUAL_CONFIG_INVALID'))
})

test('non-English dictionaries translate the Settings account label', () => {
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === 'en') continue
    const dict = localeDicts[locale]
    assert.ok(!dict['summary.accountSettings'].includes('Settings'), `${locale}:summary.accountSettings`)
  }
})

test('Chinese dictionaries localize common UI terms instead of leaving English copy', () => {
  const untranslated = /\b(?:Logo|Favicon|Settings|Host|profile|revision|query|fragment|Client ID|Scopes|token)\b/i
  for (const locale of ['zh', 'zh-Hant']) {
    for (const [key, value] of Object.entries(localeDicts[locale])) {
      if (key.endsWith('Placeholder')) continue
      const text = value.replace(/\{[^}]+\}/g, '')
      assert.doesNotMatch(text, untranslated, `${locale}:${key}`)
    }
  }
})
