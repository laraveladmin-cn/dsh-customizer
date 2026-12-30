import { homedir } from 'node:os'
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { exists, replaceFile, writeTextAtomic } from './fs-helpers.js'
import {
  readBackupMeta,
  readDesktopIconState,
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from './state.js'

const MANAGED_LINE = 'X-DeepSeek-Harness-Managed=true'
const CUSTOM_LINE = 'X-DeepSeek-Harness-Customized=true'

export function linuxAppPaths({ env = process.env, homeDir = homedir() } = {}) {
  const dataHome = String(env.XDG_DATA_HOME || '').trim()
    ? path.resolve(String(env.XDG_DATA_HOME))
    : path.join(homeDir, '.local', 'share')
  return {
    dataHome,
    entryPath: path.join(dataHome, 'applications', 'deepseek-harness.desktop'),
    pixmapPath: path.join(dataHome, 'pixmaps', 'deepseek-harness.png'),
  }
}

export async function verifyLinuxApp(appPath, { env = process.env, homeDir = homedir() } = {}) {
  const unsupported = () => Object.assign(new Error('unsupported Linux AppImage'), { code: 'DESKTOP_ICON_APP_UNSUPPORTED' })
  try {
    if (!path.isAbsolute(appPath) || !appPath.toLowerCase().endsWith('.appimage')) throw unsupported()
    const imageInfo = await stat(appPath)
    if (!imageInfo.isFile()) throw unsupported()
    const paths = linuxAppPaths({ env, homeDir })
    const entryText = await readFile(paths.entryPath, 'utf8')
    const lines = entryText.split(/\r?\n/).map((line) => line.trim())
    const managed = lines.includes(MANAGED_LINE)
    const customized = lines.includes(CUSTOM_LINE)
    if (!managed && !customized) throw unsupported()
    return { platform: 'linux', appPath, paths, entryText, managed, customized, version: '' }
  } catch (error) {
    throw error?.code === 'DESKTOP_ICON_APP_UNSUPPORTED' ? error : unsupported()
  }
}

function brandDesktopEntry(text, iconPath) {
  const lines = text.split(/\r?\n/)
  const output = []
  let iconReplaced = false
  for (const line of lines) {
    if (line.trim() === MANAGED_LINE || line.trim() === CUSTOM_LINE) continue
    if (line.startsWith('Icon=') && !iconReplaced) {
      output.push(`Icon=${iconPath}`)
      iconReplaced = true
      continue
    }
    output.push(line)
  }
  while (output.length && output[output.length - 1] === '') output.pop()
  if (!iconReplaced) output.push(`Icon=${iconPath}`)
  output.push(CUSTOM_LINE, '')
  return output.join('\n')
}

async function ensureLinuxBackup(dataDir, meta) {
  const paths = resolveDesktopIconPaths(dataDir)
  const existing = await readBackupMeta(dataDir)
  if (await exists(paths.backupComplete) && existing && existing.platform === 'linux' && existing.hadEntry) {
    return existing
  }
  await rm(paths.backupDir, { recursive: true, force: true })
  await mkdir(paths.backupDir, { recursive: true, mode: 0o700 })
  await copyFile(meta.paths.entryPath, paths.backupEntry)
  const hadPixmap = await exists(meta.paths.pixmapPath)
  if (hadPixmap) await copyFile(meta.paths.pixmapPath, paths.backupPng)
  const record = { platform: 'linux', hadEntry: true, hadPixmap, hasIconPng: hadPixmap }
  await writeFile(paths.backupMeta, JSON.stringify(record), { mode: 0o600 })
  await writeFile(paths.backupComplete, 'ok', { mode: 0o600 })
  return record
}

async function restoreLinuxOriginals(dataDir, meta, backup) {
  const paths = resolveDesktopIconPaths(dataDir)
  await replaceFile(paths.backupEntry, meta.paths.entryPath)
  if (backup.hadPixmap) {
    await replaceFile(paths.backupPng, meta.paths.pixmapPath)
  } else {
    await rm(meta.paths.pixmapPath, { force: true })
  }
}

function failPending(dataDir, state) {
  return writeDesktopIconState(dataDir, {
    ...state,
    pending: null,
    lastError: 'DESKTOP_ICON_APPLY_FAILED',
    lastErrorAt: new Date().toISOString(),
  }).then(() => ({ ok: false, code: 'DESKTOP_ICON_APPLY_FAILED' }))
}

export async function applyLinuxPending({ dataDir, appPath, env = process.env, homeDir = homedir() } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'apply') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  let meta
  try {
    meta = await verifyLinuxApp(appPath, { env, homeDir })
  } catch {
    return failPending(dataDir, state)
  }
  try {
    if (!(await exists(paths.stagePng))) throw new Error('staged icon missing')
    await ensureLinuxBackup(dataDir, meta)
    await mkdir(path.dirname(meta.paths.pixmapPath), { recursive: true, mode: 0o755 })
    await replaceFile(paths.stagePng, meta.paths.pixmapPath)
    const nextEntry = brandDesktopEntry(meta.entryText, meta.paths.pixmapPath)
    await mkdir(path.dirname(meta.paths.entryPath), { recursive: true, mode: 0o755 })
    await writeTextAtomic(meta.paths.entryPath, nextEntry, 0o644)
    await writeDesktopIconState(dataDir, {
      ...state,
      installed: 'branded',
      appliedAt: new Date().toISOString(),
      appliedSource: state.pending.source,
      pending: null,
      lastError: null,
      lastErrorAt: null,
    })
    return { ok: true }
  } catch {
    try {
      const backup = await readBackupMeta(dataDir)
      if (backup && backup.platform === 'linux') await restoreLinuxOriginals(dataDir, meta, backup)
      await rm(paths.backupDir, { recursive: true, force: true })
    } catch { /* best-effort rollback */ }
    await writeDesktopIconState(dataDir, {
      ...state,
      installed: 'default',
      appliedAt: null,
      appliedSource: null,
      pending: null,
      lastError: 'DESKTOP_ICON_APPLY_FAILED',
      lastErrorAt: new Date().toISOString(),
    })
    return { ok: false, code: 'DESKTOP_ICON_APPLY_FAILED' }
  }
}

export async function restoreLinuxPending({ dataDir, appPath, env = process.env, homeDir = homedir() } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'restore') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  try {
    const meta = await verifyLinuxApp(appPath, { env, homeDir })
    const backup = await readBackupMeta(dataDir)
    if (!backup || backup.platform !== 'linux' || !(await exists(paths.backupComplete))) {
      throw new Error('backup unavailable')
    }
    await restoreLinuxOriginals(dataDir, meta, backup)
    await rm(paths.backupDir, { recursive: true, force: true })
    await rm(paths.stageDir, { recursive: true, force: true })
    await writeDesktopIconState(dataDir, {
      installed: 'default',
      appliedAt: null,
      appliedSource: null,
      pending: null,
      lastError: null,
      lastErrorAt: null,
    })
    return { ok: true }
  } catch {
    await writeDesktopIconState(dataDir, {
      ...state,
      pending: null,
      lastError: 'DESKTOP_ICON_RESTORE_FAILED',
      lastErrorAt: new Date().toISOString(),
    })
    return { ok: false, code: 'DESKTOP_ICON_RESTORE_FAILED' }
  }
}
