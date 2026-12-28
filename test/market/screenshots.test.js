import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SUPPORTED_LOCALES } from '../../src/shared/constants.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const MAX_TOTAL = 384 * 1024
const RASTER = /\.(?:png|jpe?g|webp)$/i

test('market screenshots are valid, lightweight raster images declared for the catalog', async () => {
  const list = JSON.parse(await readFile(path.join(root, 'screenshots.json'), 'utf8'))
  assert.ok(Array.isArray(list))
  assert.ok(list.length >= 1 && list.length <= 8)
  assert.equal(new Set(list).size, list.length)
  assert.equal(list[0], 'docs/images/market/applied.zh.webp')
  assert.ok(list.slice(0, 4).every((image) => image.includes('/applied.')), 'applied main-UI screenshots lead the catalog')
  let total = 0
  for (const relative of list) {
    assert.match(relative, RASTER)
    assert.ok(!relative.startsWith('/') && !relative.split('/').includes('..'))
    const full = path.join(root, relative)
    const info = await stat(full)
    assert.ok(info.size > 0 && info.size <= 5 * 1024 * 1024)
    total += info.size
    const magic = (await readFile(full)).subarray(0, 16)
    assert.equal(magic.subarray(0, 4).toString('latin1'), 'RIFF')
    assert.equal(magic.subarray(8, 12).toString('latin1'), 'WEBP')
  }
  assert.ok(total <= MAX_TOTAL, `screenshot set is ${total} bytes`)
})

test('README and every localized detail doc embed existing effect previews', async () => {
  const zhReadme = await readFile(path.join(root, 'README.md'), 'utf8')
  assert.ok(zhReadme.includes('docs/images/market/applied.zh.webp'))
  assert.ok(zhReadme.indexOf('docs/images/market/applied.zh.webp') < zhReadme.indexOf('docs/images/market/config.zh.webp'))
  const enReadme = await readFile(path.join(root, 'docs/readme/en.md'), 'utf8')
  assert.ok(enReadme.includes('../images/market/applied.en.webp'))
  for (const locale of SUPPORTED_LOCALES) {
    const file = locale === 'zh' ? 'README.md' : `docs/readme/${locale}.md`
    const full = path.join(root, file)
    const text = await readFile(full, 'utf8')
    const images = [...text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)]
      .map((match) => match[1])
      .filter((link) => link.endsWith('.webp'))
    assert.ok(images.length >= 1, `${locale} README preview image`)
    assert.ok(images[0].endsWith(locale === 'zh' || locale === 'zh-Hant' ? '/applied.zh.webp' : '/applied.en.webp'), `${locale} README must lead with the applied main UI`)
    for (const image of images) {
      assert.match(image, /^\.\.?\/images\/market\/|^docs\/images\/market\//)
      await stat(path.resolve(path.dirname(full), image))
    }
  }

  let detailCount = 0
  for (const locale of SUPPORTED_LOCALES) {
    const file = locale === 'zh' ? 'docs/DETAIL.md' : `docs/DETAIL.${locale}.md`
    const full = path.join(root, file)
    const text = await readFile(full, 'utf8')
    const images = [...text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)]
      .map((match) => match[1])
      .filter((link) => /^images\/market\//.test(link))
    assert.ok(images.length >= 3, `${locale} detail previews`)
    assert.ok(images[0].endsWith(locale === 'zh' || locale === 'zh-Hant' ? '/applied.zh.webp' : '/applied.en.webp'), `${locale} detail must lead with the applied main UI`)
    for (const image of images) {
      await stat(path.resolve(path.dirname(full), image))
    }
    detailCount += 1
  }
  assert.equal(detailCount, 19)
})

test('package manifest includes the catalog screenshot declaration and preview images', async () => {
  const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  assert.ok(pkg.files.includes('screenshots.json'))
  assert.ok(pkg.files.includes('docs/images'))
  const marketImages = await readdir(path.join(root, 'docs/images/market'))
  assert.ok(marketImages.filter((name) => name.endsWith('.webp')).length >= 5)
})
