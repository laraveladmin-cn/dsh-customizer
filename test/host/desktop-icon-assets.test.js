import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { buildMacIconAssets } from '../../src/host/desktop-icon/mac-assets.js'
import { validateDesktopLogoBytes } from '../../src/host/desktop-icon/logo-bytes.js'
import {
  buildPngIconAssets,
  buildIco,
  decodePng,
  encodePngImage,
  fitSquare,
  parseIco,
} from '../../src/host/desktop-icon/png-icon.js'
import { resolveDesktopIconPaths } from '../../src/host/desktop-icon/state.js'

async function tempDir(prefix) {
  return mkdtemp(path.join(tmpdir(), prefix))
}

test('PNG decoder/encoder roundtrip preserves the fixture image', async () => {
  const bytes = await readFile('test/fixtures/logo.png')
  const image = decodePng(bytes)
  assert.ok(image.width > 0 && image.height > 0)
  assert.equal(image.data.length, image.width * image.height * 4)
  const reencoded = encodePngImage(image.width, image.height, image.data)
  const again = decodePng(reencoded)
  assert.equal(again.width, image.width)
  assert.equal(again.height, image.height)
  assert.deepEqual(Buffer.from(again.data), Buffer.from(image.data))
})

test('fitSquare pads a non-square image on white and stays opaque', () => {
  const source = {
    width: 4,
    height: 2,
    data: new Uint8Array(4 * 2 * 4).fill(128),
  }
  for (let i = 3; i < source.data.length; i += 4) source.data[i] = 255
  const fitted = fitSquare(source, 8)
  assert.equal(fitted.length, 8 * 8 * 4)
  assert.equal(fitted[3], 255)
  assert.equal(fitted[0], 255)
  assert.equal(fitted[(4 * 8 + 4) * 4], 128)
})

test('cross-platform PNG/ICO asset builder creates 16/32/48/256 frames', async () => {
  const dir = await tempDir('dsh-icon-png-')
  try {
    const result = await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir: dir })
    assert.deepEqual(result, { ok: true })
    const paths = resolveDesktopIconPaths(dir)
    const png = await readFile(paths.stagePng)
    assert.equal(decodePng(png).width, 256)
    const ico = await readFile(paths.stageIco)
    const frames = parseIco(ico)
    assert.deepEqual(frames.map((frame) => frame.width), [16, 32, 48, 256])
    assert.equal(frames.at(-1).bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    const rebuilt = buildIco(frames.map((frame) => ({ size: frame.width, bytes: frame.bytes })))
    assert.deepEqual(parseIco(rebuilt).map((frame) => frame.width), [16, 32, 48, 256])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('cross-platform builder rejects non-PNG logos with a stable code', async () => {
  const dir = await tempDir('dsh-icon-png-bad-')
  try {
    const result = await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.jpg'), dataDir: dir })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'DESKTOP_ICON_LOGO_INVALID')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('macOS asset builder produces ICNS and a 1024px PNG', { skip: process.platform !== 'darwin' }, async () => {
  const dir = await tempDir('dsh-icon-mac-')
  try {
    const result = await buildMacIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir: dir })
    assert.deepEqual(result, { ok: true })
    const paths = resolveDesktopIconPaths(dir)
    const png = await readFile(paths.stagePng)
    assert.equal(png.readUInt32BE(16), 1024)
    assert.equal(png.readUInt32BE(20), 1024)
    const icns = await readFile(paths.stageIcns)
    assert.equal(icns.subarray(0, 4).toString('latin1'), 'icns')
    assert.ok((await stat(paths.stageIcns)).size > 1000)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})


test('desktop Logo validation accepts safe static SVG with local gradients', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop stop-color="#fff"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`
  const valid = validateDesktopLogoBytes(Buffer.from(svg), { allowSvg: true })
  assert.equal(valid.ok, true)
  assert.equal(valid.meta.format, 'svg')
  assert.equal(validateDesktopLogoBytes(Buffer.from(svg), { allowSvg: false }).ok, false)
  const unsafe = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script><rect width="100" height="100"/></svg>`
  assert.equal(validateDesktopLogoBytes(Buffer.from(unsafe), { allowSvg: true }).ok, false)
  const external = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="url(https://evil.example/x)"/></svg>`
  assert.equal(validateDesktopLogoBytes(Buffer.from(external), { allowSvg: true }).ok, false)
})

test('macOS asset builder rasterizes a safe SVG Logo', { skip: process.platform !== 'darwin' }, async () => {
  const dir = await tempDir('dsh-icon-svg-')
  try {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop stop-color="#123456"/><stop offset="1" stop-color="#abcdef"/></linearGradient></defs><rect width="100" height="100" rx="16" fill="url(#g)"/></svg>`
    const result = await buildMacIconAssets({ logoBytes: Buffer.from(svg), dataDir: dir })
    assert.deepEqual(result, { ok: true })
    const paths = resolveDesktopIconPaths(dir)
    const png = await readFile(paths.stagePng)
    assert.equal(png.readUInt32BE(16), 1024)
    assert.equal(png.readUInt32BE(20), 1024)
    assert.equal((await readFile(paths.stageIcns)).subarray(0, 4).toString('latin1'), 'icns')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
