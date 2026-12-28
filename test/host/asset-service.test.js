import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { assetExists, pruneAssets, readAsset, uploadAsset } from '../../src/host/asset-service.js'

async function fixture(name) {
  return readFile(new URL(`../fixtures/${name}`, import.meta.url))
}

test('uploads, deduplicates, reads and prunes managed assets', async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-customizer-assets-'))
  try {
    const png = await fixture('logo.png')
    const first = await uploadAsset({ dataDir, bytes: png, kind: 'logo', name: '../logo.png' })
    assert.equal(first.ok, true)
    assert.match(first.ref, /^asset:[a-f0-9]{64}$/)
    assert.equal(first.asset.name, 'logo.png')
    assert.equal(first.asset.width, 32)
    const second = await uploadAsset({ dataDir, bytes: png, kind: 'logo', name: 'again.png' })
    assert.equal(second.ref, first.ref)
    const id = first.ref.slice('asset:'.length)
    assert.equal(await assetExists(dataDir, id), true)
    const stored = await readAsset(dataDir, id)
    assert.equal(stored.meta.mime, 'image/png')
    assert.deepEqual(Buffer.from(stored.bytes), png)
    await pruneAssets(dataDir, new Set([id]))
    assert.equal(await assetExists(dataDir, id), true)
    await pruneAssets(dataDir, new Set())
    assert.equal(await assetExists(dataDir, id), false)
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('rejects invalid kinds, formats, unsafe SVG and oversized bytes', async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-customizer-assets-'))
  try {
    assert.equal((await uploadAsset({ dataDir, bytes: await fixture('logo.png'), kind: 'other', name: 'x.png' })).code, 'ASSET_KIND_INVALID')
    assert.equal((await uploadAsset({ dataDir, bytes: await fixture('unsafe.svg'), kind: 'favicon', name: 'x.svg' })).code, 'IMAGE_SVG_UNSAFE')
    assert.equal((await uploadAsset({ dataDir, bytes: Buffer.from('not-an-image'), kind: 'logo', name: 'x.png' })).code, 'IMAGE_FORMAT_UNSUPPORTED')
    const big = Buffer.alloc(512 * 1024 + 1)
    assert.equal((await uploadAsset({ dataDir, bytes: big, kind: 'logo', name: 'big.png' })).code, 'IMAGE_TOO_LARGE')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('uses DSH attachment validation when available and maps decode failure', async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'dsh-customizer-assets-'))
  const attachments = {
    imageLimits: { maxImageBytes: 1024 * 1024, mediaTypes: ['image/png', 'image/jpeg', 'image/webp'] },
    async validateImage() { return undefined },
  }
  try {
    const ok = await uploadAsset({ dataDir, bytes: await fixture('logo.png'), kind: 'logo', name: 'logo.png', attachments })
    assert.equal(ok.ok, true)
    const rejecting = { ...attachments, async validateImage() { throw new Error('decode') } }
    const failed = await uploadAsset({ dataDir, bytes: await fixture('logo.webp'), kind: 'logo', name: 'logo.webp', attachments: rejecting })
    assert.equal(failed.code, 'IMAGE_DECODE_FAILED')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})
