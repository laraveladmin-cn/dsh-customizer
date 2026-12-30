import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { buildPngIconAssets, parseIco } from '../../src/host/desktop-icon/png-icon.js'
import { resolveDesktopIconPaths } from '../../src/host/desktop-icon/state.js'
import { patchPeIcon } from '../../src/host/desktop-icon/win-pe.js'
import { buildPeFixture } from '../helpers/pe-fixture.js'

function directoryEntries(buffer, offset) {
  const named = buffer.readUInt16LE(offset + 12)
  const ids = buffer.readUInt16LE(offset + 14)
  const entries = []
  for (let index = 0; index < named + ids; index += 1) {
    const at = offset + 16 + index * 8
    const name = buffer.readUInt32LE(at)
    if (name & 0x80000000) continue
    const raw = buffer.readUInt32LE(at + 4)
    entries.push({ id: name, directory: Boolean(raw & 0x80000000), offset: raw & 0x7fffffff })
  }
  return entries
}

function resourceLeaves(buffer, rootOffset, typeId) {
  const type = directoryEntries(buffer, rootOffset).find((entry) => entry.id === typeId)
  assert.ok(type?.directory)
  const leaves = []
  for (const idEntry of directoryEntries(buffer, rootOffset + type.offset)) {
    assert.equal(idEntry.directory, true)
    for (const language of directoryEntries(buffer, rootOffset + idEntry.offset)) {
      leaves.push({ id: idEntry.id, dataEntry: rootOffset + language.offset })
    }
  }
  return leaves
}

function rvaToOffset(buffer, rva) {
  const peOffset = buffer.readUInt32LE(0x3c)
  const coff = peOffset + 4
  const opt = coff + 20
  const optionalSize = buffer.readUInt16LE(coff + 16)
  const count = buffer.readUInt16LE(coff + 2)
  for (let index = 0; index < count; index += 1) {
    const header = opt + optionalSize + index * 40
    const va = buffer.readUInt32LE(header + 12)
    const rawSize = buffer.readUInt32LE(header + 16)
    const rawPointer = buffer.readUInt32LE(header + 20)
    if (rva >= va && rva < va + rawSize) return rawPointer + (rva - va)
  }
  return -1
}

async function makeIco() {
  const dir = await mkdtemp(path.join(tmpdir(), 'dsh-pe-'))
  try {
    const result = await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir: dir })
    assert.equal(result.ok, true)
    return await readFile(resolveDesktopIconPaths(dir).stageIco)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function assertPatchedIcons(patched, frames, iconIds) {
  const root = 0x400
  const iconLeaves = resourceLeaves(patched, root, 3)
  for (let index = 0; index < frames.length; index += 1) {
    const entry = iconLeaves[index].dataEntry
    const frameRva = patched.readUInt32LE(entry)
    assert.equal(patched.readUInt32LE(entry + 4), frames[index].bytes.length)
    assert.ok(frameRva >= 0x1000)
    const position = rvaToOffset(patched, frameRva)
    assert.ok(position >= 0)
    assert.deepEqual(patched.subarray(position, position + frames[index].bytes.length), frames[index].bytes)
  }
  for (let index = frames.length; index < iconLeaves.length; index += 1) {
    assert.equal(patched.readUInt32LE(iconLeaves[index].dataEntry), patched.readUInt32LE(iconLeaves[0].dataEntry))
    assert.equal(patched.readUInt32LE(iconLeaves[index].dataEntry + 4), frames[0].bytes.length)
  }
  const [groupLeaf] = resourceLeaves(patched, root, 14)
  const groupRva = patched.readUInt32LE(groupLeaf.dataEntry)
  const groupSize = patched.readUInt32LE(groupLeaf.dataEntry + 4)
  const groupPosition = rvaToOffset(patched, groupRva)
  const group = patched.subarray(groupPosition, groupPosition + groupSize)
  assert.equal(group.readUInt16LE(4), frames.length)
  for (let index = 0; index < frames.length; index += 1) {
    assert.equal(group[6 + index * 14], frames[index].width === 256 ? 0 : frames[index].width)
    assert.equal(group.readUInt32LE(6 + index * 14 + 8), frames[index].bytes.length)
    assert.equal(group.readUInt16LE(6 + index * 14 + 12), iconIds[index])
  }
}

test('PE icon patcher rewrites resources in place and removes the certificate overlay', async () => {
  const ico = await makeIco()
  const frames = parseIco(ico)
  const fixture = buildPeFixture({ iconCount: 6, signed: true })
  const originalHeader = fixture.buffer.subarray(0, 0x400)
  const patched = patchPeIcon(Buffer.from(fixture.buffer), ico)
  assert.equal(patched.length, fixture.buffer.length - 64)
  assert.ok(patched.length < fixture.buffer.length)
  const peOffset = patched.readUInt32LE(0x3c)
  const coff = peOffset + 4
  const opt = coff + 20
  assert.equal(patched.readUInt16LE(coff + 2), 1)
  assert.equal(patched.readUInt32LE(opt + 112 + 4 * 8), 0)
  assert.equal(patched.readUInt32LE(opt + 112 + 4 * 8 + 4), 0)
  assert.equal(patched.readUInt32LE(opt + 64), 0)
  assert.deepEqual(patched.subarray(0x400, 1024), fixture.buffer.subarray(0x400, 1024))
  assert.deepEqual(patched.subarray(0, 0x3c), originalHeader.subarray(0, 0x3c))
  assertPatchedIcons(patched, frames, [1, 2, 3, 4])
})

test('PE icon patcher reuses existing icon ids when the executable has fewer frames', async () => {
  const ico = await makeIco()
  const frames = parseIco(ico).slice(-2)
  const patched = patchPeIcon(Buffer.from(buildPeFixture({ iconCount: 2, signed: false }).buffer), ico)
  assertPatchedIcons(patched, frames, [1, 2])
})

test('PE icon patcher rejects invalid images and files with unknown overlays', async () => {
  const ico = await makeIco()
  assert.throws(() => patchPeIcon(Buffer.from('not a PE'), ico), (error) => error.code === 'DESKTOP_ICON_BUILD_FAILED')
  const fixture = buildPeFixture({ iconCount: 4, signed: false })
  const withOverlay = Buffer.concat([fixture.buffer, Buffer.from('extra')])
  assert.throws(() => patchPeIcon(withOverlay, ico), (error) => error.code === 'DESKTOP_ICON_BUILD_FAILED')
  assert.throws(() => patchPeIcon(Buffer.from(fixture.buffer), Buffer.from('bad')), /invalid ICO|truncated ICO/)
})
