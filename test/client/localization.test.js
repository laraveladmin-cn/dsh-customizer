import test from 'node:test'
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SUPPORTED_LOCALES } from '../../src/shared/constants.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const GUIDE_URL = 'https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.0/lib/SERVER_AGENT_GUIDE.md'

test('all 19 locales have metadata, README and localized detail docs', async () => {
  assert.equal(SUPPORTED_LOCALES.length, 19)
  for (const locale of SUPPORTED_LOCALES) {
    const metaFile = path.join(root, 'locale', `${locale}.json`)
    const meta = JSON.parse(await readFile(metaFile, 'utf8')).meta
    assert.equal(meta.title, 'DSH Customizer')
    assert.ok(meta.description.trim().length > 20, `${locale} description`)
    const expectedDetail = locale === 'zh' ? 'docs/DETAIL.md' : `docs/DETAIL.${locale}.md`
    assert.equal(meta.detail, expectedDetail, `${locale} detail pointer`)
    await access(path.join(root, expectedDetail))

    const readme = locale === 'zh'
      ? path.join(root, 'README.md')
      : path.join(root, 'docs/readme', `${locale}.md`)
    const text = await readFile(readme, 'utf8')
    assert.ok(text.includes('DSH Customizer'), `${locale} README title`)
    assert.ok(text.includes(GUIDE_URL), `${locale} README public guide URL`)
    assert.ok(!text.includes('{{'), `${locale} README placeholder`)
    assert.ok(!/\bTODO\b/.test(text), `${locale} README TODO`)
  }
})

test('every localized README links the full language switch', async () => {
  for (const locale of SUPPORTED_LOCALES) {
    const readme = locale === 'zh'
      ? path.join(root, 'README.md')
      : path.join(root, 'docs/readme', `${locale}.md`)
    const text = await readFile(readme, 'utf8')
    for (const other of SUPPORTED_LOCALES) {
      if (other === locale) continue
      const link = other === 'zh' ? '../../README.md' : `${other}.md`
      assert.ok(text.includes(link), `${locale} README is missing language link ${link}`)
    }
  }
})
