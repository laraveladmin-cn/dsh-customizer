import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { exists, replaceFile, withRetry } from './fs-helpers.js'
import { patchPeIcon } from './win-pe.js'
import {
  readBackupMeta,
  readDesktopIconState,
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from './state.js'

const failure = () => Object.assign(new Error('unsupported Windows bundle'), { code: 'DESKTOP_ICON_APP_UNSUPPORTED' })

export async function verifyWindowsApp(appPath) {
  try {
    if (!path.isAbsolute(appPath) || !appPath.toLowerCase().endsWith('.exe')) throw failure()
    const exeDir = path.dirname(appPath)
    const resourcesDir = path.join(exeDir, 'resources')
    const appAsar = path.join(resourcesDir, 'app.asar')
    const updateYml = path.join(resourcesDir, 'app-update.yml')
    const iconPngPath = path.join(resourcesDir, 'icon.png')
    const trayIcoPath = path.join(resourcesDir, 'tray.ico')
    if (!(await exists(appAsar)) || !(await exists(iconPngPath))) throw failure()
    const updateText = await readFile(updateYml, 'utf8')
    if (!/download\.deepseek\.com\/dsh-desk/i.test(updateText)) throw failure()
    const exeInfo = await stat(appPath)
    if (!exeInfo.isFile()) throw failure()
    const asarInfo = await stat(appAsar)
    return {
      platform: 'win32',
      exePath: appPath,
      resourcesDir,
      iconPngPath,
      trayIcoPath,
      hasTray: await exists(trayIcoPath),
      version: `${asarInfo.size}:${Math.trunc(asarInfo.mtimeMs)}`,
    }
  } catch (error) {
    throw error?.code === failure().code ? error : failure()
  }
}

async function ensureWindowsBackup(dataDir, meta) {
  const paths = resolveDesktopIconPaths(dataDir)
  const existing = await readBackupMeta(dataDir)
  if (await exists(paths.backupComplete)
    && existing
    && existing.platform === 'win32'
    && existing.version === meta.version) {
    return existing
  }
  await rm(paths.backupDir, { recursive: true, force: true })
  await mkdir(paths.backupDir, { recursive: true, mode: 0o700 })
  await copyFile(meta.exePath, paths.backupExecutable)
  await copyFile(meta.iconPngPath, paths.backupPng)
  if (meta.hasTray) await copyFile(meta.trayIcoPath, paths.backupTray)
  const record = {
    platform: 'win32',
    version: meta.version,
    executable: path.basename(meta.exePath),
    hasIconPng: true,
    hasTray: meta.hasTray,
  }
  await writeFile(paths.backupMeta, JSON.stringify(record), { mode: 0o600 })
  await writeFile(paths.backupComplete, 'ok', { mode: 0o600 })
  return record
}

async function restoreWindowsOriginals(dataDir, meta, backup) {
  const paths = resolveDesktopIconPaths(dataDir)
  await withRetry(() => replaceFile(paths.backupExecutable, meta.exePath))
  await withRetry(() => replaceFile(paths.backupPng, meta.iconPngPath))
  if (backup.hasTray) await withRetry(() => replaceFile(paths.backupTray, meta.trayIcoPath))
}

function failPending(dataDir, state) {
  return writeDesktopIconState(dataDir, {
    ...state,
    pending: null,
    lastError: 'DESKTOP_ICON_APPLY_FAILED',
    lastErrorAt: new Date().toISOString(),
  }).then(() => ({ ok: false, code: 'DESKTOP_ICON_APPLY_FAILED' }))
}

export async function applyWindowsPending({ dataDir, appPath } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'apply') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  let meta
  try {
    meta = await verifyWindowsApp(appPath)
  } catch {
    return failPending(dataDir, state)
  }
  try {
    if (!(await exists(paths.stageIco)) || !(await exists(paths.stagePng))) throw new Error('staged icon missing')
    await ensureWindowsBackup(dataDir, meta)
    const icoBytes = await readFile(paths.stageIco)
    const exeBytes = await readFile(meta.exePath)
    const patched = patchPeIcon(exeBytes, icoBytes)
    const tempExe = `${meta.exePath}.dc-brand-${process.pid}`
    try {
      await writeFile(tempExe, patched, { mode: 0o700 })
      await withRetry(() => rename(tempExe, meta.exePath))
    } catch (error) {
      await rm(tempExe, { force: true }).catch(() => {})
      throw error
    }
    await withRetry(() => replaceFile(paths.stagePng, meta.iconPngPath))
    if (meta.hasTray) await withRetry(() => replaceFile(paths.stageIco, meta.trayIcoPath))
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
      if (backup && backup.platform === 'win32' && backup.version === meta.version) {
        await restoreWindowsOriginals(dataDir, meta, backup)
      }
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

export async function restoreWindowsPending({ dataDir, appPath } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'restore') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  try {
    const meta = await verifyWindowsApp(appPath)
    const backup = await readBackupMeta(dataDir)
    if (!backup || backup.platform !== 'win32' || backup.version !== meta.version || !(await exists(paths.backupComplete))) {
      throw new Error('backup unavailable')
    }
    await restoreWindowsOriginals(dataDir, meta, backup)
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
