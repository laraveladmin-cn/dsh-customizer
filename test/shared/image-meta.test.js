import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

import { validateImageBytes } from '../../src/shared/image-meta.js'

async function fixture(name) {
  return new Uint8Array(await readFile(new URL(`../fixtures/${name}`, import.meta.url)))
}

test('detects and validates PNG, JPEG and WebP logos', async () => {
  for (const file of ['logo.png', 'logo.jpg', 'logo.webp']) {
    const result = validateImageBytes(await fixture(file), 'logo')
    assert.equal(result.ok, true, file)
    assert.equal(result.meta.width, 32, file)
    assert.equal(result.meta.height, 32, file)
  }
})

test('supports ICO and static SVG favicons', async () => {
  const ico = validateImageBytes(await fixture('favicon.ico'), 'favicon')
  assert.equal(ico.ok, true)
  assert.equal(ico.meta.format, 'ico')
  assert.equal(ico.meta.width, 32)
  const svg = validateImageBytes(await fixture('favicon.svg'), 'favicon')
  assert.equal(svg.ok, true)
  assert.equal(svg.meta.mime, 'image/svg+xml')
  assert.equal(svg.meta.width, 32)
})

test('rejects unsafe SVG, wrong formats, bad aspect ratio and oversized bytes', async () => {
  assert.equal(validateImageBytes(await fixture('unsafe.svg'), 'favicon').code, 'IMAGE_SVG_UNSAFE')
  assert.equal(validateImageBytes(await fixture('logo.png'), 'favicon').ok, true)
  assert.equal(validateImageBytes(await fixture('favicon.svg'), 'logo').code, 'IMAGE_FORMAT_UNSUPPORTED')
  assert.equal(validateImageBytes(await fixture('wide.png'), 'logo').code, 'IMAGE_ASPECT_INVALID')
  const huge = new Uint8Array(512 * 1024 + 1)
  assert.equal(validateImageBytes(huge, 'logo').code, 'IMAGE_TOO_LARGE')
  assert.equal(validateImageBytes(new Uint8Array(), 'logo').code, 'IMAGE_EMPTY')
  assert.equal(validateImageBytes(new Uint8Array([1, 2, 3, 4]), 'logo').code, 'IMAGE_FORMAT_UNSUPPORTED')
})
