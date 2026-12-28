import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { ASSET_ID_PATTERN } from '../shared/constants.js'
import { validateImageBytes } from '../shared/image-meta.js'
import { resolveAssetsDir } from './paths.js'

function safeName(raw) {
  const name = path.basename(String(raw || 'image'))
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200)
  return cleaned || 'image'
}

async function validateRasterWithDsh(attachments, bytes, meta, name) {
  if (!attachments || typeof attachments.validateImage !== 'function') return true
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(meta.mime)) return true
  const limits = attachments.imageLimits
  if (!limits || !Array.isArray(limits.mediaTypes) || !limits.mediaTypes.includes(meta.mime)) return true
  if (Number.isFinite(limits.maxImageBytes) && bytes.length > limits.maxImageBytes) return true
  try {
    await attachments.validateImage({ data: bytes, mediaType: meta.mime, name })
    return true
  } catch {
    return false
  }
}

/**
 * Validate and store a local image as a content-addressed managed asset.
 * @returns {Promise<{ok: true, ref: string, asset: object} | {ok: false, code: string}>}
 */
export async function uploadAsset({ dataDir, bytes, kind, name, attachments }) {
  if (!['logo', 'favicon'].includes(kind)) return { ok: false, code: 'ASSET_KIND_INVALID' }
  const checked = validateImageBytes(bytes, kind)
  if (!checked.ok) return { ok: false, code: checked.code }
  const meta = checked.meta
  const displayName = safeName(name)
  if (!(await validateRasterWithDsh(attachments, bytes, meta, displayName))) {
    return { ok: false, code: 'IMAGE_DECODE_FAILED' }
  }
  const id = createHash('sha256').update(bytes).digest('hex')
  const dir = resolveAssetsDir(dataDir)
  await mkdir(dir, { recursive: true })
  const file = path.join(dir, `${id}.bin`)
  const metaFile = path.join(dir, `${id}.json`)
  let existed = false
  try {
    await stat(file)
    existed = true
  } catch { /* new asset */ }
  if (!existed) {
    await writeFile(file, bytes, { mode: 0o600, flag: 'wx' })
    const record = {
      id,
      kind,
      name: displayName,
      mime: meta.mime,
      ext: meta.ext,
      width: meta.width,
      height: meta.height,
      bytes: meta.bytes,
      createdAt: new Date().toISOString(),
    }
    await writeFile(metaFile, JSON.stringify(record), { mode: 0o600 })
    return { ok: true, ref: `asset:${id}`, asset: record }
  }
  try {
    const existing = JSON.parse(await readFile(metaFile, 'utf8'))
    return { ok: true, ref: `asset:${id}`, asset: existing }
  } catch {
    return { ok: true, ref: `asset:${id}`, asset: { id, kind, name: displayName, ...meta } }
  }
}

export async function assetExists(dataDir, id) {
  if (!ASSET_ID_PATTERN.test(String(id || ''))) return false
  try {
    await stat(path.join(resolveAssetsDir(dataDir), `${id}.bin`))
    await stat(path.join(resolveAssetsDir(dataDir), `${id}.json`))
    return true
  } catch {
    return false
  }
}

export async function readAsset(dataDir, id) {
  if (!ASSET_ID_PATTERN.test(String(id || ''))) return null
  const dir = resolveAssetsDir(dataDir)
  try {
    const meta = JSON.parse(await readFile(path.join(dir, `${id}.json`), 'utf8'))
    if (meta.id !== id || typeof meta.mime !== 'string') return null
    const bytes = await readFile(path.join(dir, `${id}.bin`))
    return { meta, bytes }
  } catch {
    return null
  }
}

/** Delete managed assets that are no longer referenced by the manual configuration. */
export async function pruneAssets(dataDir, usedIds) {
  const dir = resolveAssetsDir(dataDir)
  let names
  try {
    names = await readdir(dir)
  } catch (error) {
    if (error?.code === 'ENOENT') return
    throw error
  }
  for (const name of names) {
    const match = /^([a-f0-9]{64})\.(?:bin|json)$/.exec(name)
    if (!match || usedIds.has(match[1])) continue
    try {
      await unlink(path.join(dir, name))
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
  }
}
