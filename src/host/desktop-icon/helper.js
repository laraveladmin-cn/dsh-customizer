/**
 * Detached macOS compatibility helper.
 *
 * The Host process prepares the branded resources and a pending state, then
 * spawns this script with Electron in Node mode. It waits for the Desktop
 * main process to exit, swaps the icon resources, ad-hoc re-signs the outer
 * bundle (without touching nested signatures) and records the result. Restore
 * copies the backed-up resources, main executable and `_CodeSignature` folder
 * back, which restores the original Developer ID signature byte-for-byte.
 */

import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { isSupportedBundleId } from '../../shared/desktop-icon.js'
import { exists, replaceFile } from './fs-helpers.js'
import { applyLinuxPending, restoreLinuxPending } from './linux.js'
import { runCommand } from './run.js'
import { applyWindowsPending, restoreWindowsPending } from './win.js'
import {
  readBackupMeta,
  readDesktopIconState,
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from './state.js'

const LSREGISTER = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'

async function refreshMacIconCache(appPath, run) {
  try { await run('/usr/bin/touch', [appPath]) } catch { /* best-effort cache refresh */ }
  try { await run(LSREGISTER, ['-f', appPath]) } catch { /* best-effort cache refresh */ }
  try { await run('/usr/bin/killall', ['Dock']) } catch { /* Dock may be unavailable */ }
}

async function plutilExtract(key, plistPath, run) {
  const { stdout } = await run('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', plistPath])
  return String(stdout || '').trim()
}

export async function readBundleMeta(appPath, run = runCommand) {
  const failure = Object.assign(new Error('bundle metadata unavailable'), { code: 'DESKTOP_ICON_APP_UNSUPPORTED' })
  try {
    const contents = path.join(appPath, 'Contents')
    const plist = path.join(contents, 'Info.plist')
    const bundleId = await plutilExtract('CFBundleIdentifier', plist, run)
    if (!isSupportedBundleId(bundleId)) throw failure
    const rawExecutable = await plutilExtract('CFBundleExecutable', plist, run)
    if (!rawExecutable || path.basename(rawExecutable) !== rawExecutable) throw failure
    const version = await plutilExtract('CFBundleShortVersionString', plist, run)
    const resourcesDir = path.join(contents, 'Resources')
    const macosDir = path.join(contents, 'MacOS')
    const signatureDir = path.join(contents, '_CodeSignature')
    const executablePath = path.join(macosDir, rawExecutable)
    for (const required of [path.join(resourcesDir, 'icon.icns'), signatureDir, executablePath]) {
      if (!(await exists(required))) throw failure
    }
    return {
      appPath,
      resourcesDir,
      macosDir,
      signatureDir,
      executablePath,
      executable: rawExecutable,
      version,
    }
  } catch (error) {
    throw error?.code === failure.code ? error : failure
  }
}

async function ensureBackup(dataDir, meta) {
  const paths = resolveDesktopIconPaths(dataDir)
  const existing = await readBackupMeta(dataDir)
  const complete = await exists(paths.backupComplete)
  if (complete && existing && existing.version === meta.version && existing.executable === meta.executable) {
    return existing
  }
  await rm(paths.backupDir, { recursive: true, force: true })
  await mkdir(paths.backupDir, { recursive: true, mode: 0o700 })
  await copyFile(path.join(meta.resourcesDir, 'icon.icns'), paths.backupIcns)
  const hasIconPng = await exists(path.join(meta.resourcesDir, 'icon.png'))
  if (hasIconPng) await copyFile(path.join(meta.resourcesDir, 'icon.png'), paths.backupPng)
  await cp(meta.executablePath, paths.backupExecutable, { force: true })
  await cp(meta.signatureDir, paths.backupSignature, { recursive: true, force: true })
  const record = { platform: 'darwin', version: meta.version, executable: meta.executable, hasIconPng }
  await writeFile(paths.backupMeta, JSON.stringify(record), { mode: 0o600 })
  await writeFile(paths.backupComplete, 'ok', { mode: 0o600 })
  return record
}

async function restoreOriginals(dataDir, meta, backup) {
  const paths = resolveDesktopIconPaths(dataDir)
  await replaceFile(paths.backupIcns, path.join(meta.resourcesDir, 'icon.icns'))
  if (backup.hasIconPng) {
    await replaceFile(paths.backupPng, path.join(meta.resourcesDir, 'icon.png'))
  } else {
    await rm(path.join(meta.resourcesDir, 'icon.png'), { force: true })
  }
  await rm(meta.signatureDir, { recursive: true, force: true })
  await cp(paths.backupSignature, meta.signatureDir, { recursive: true, force: true })
  await replaceFile(paths.backupExecutable, meta.executablePath)
}

function errorCodeFor(action) {
  return action === 'restore' ? 'DESKTOP_ICON_RESTORE_FAILED' : 'DESKTOP_ICON_APPLY_FAILED'
}

async function failPending(dataDir, state, action) {
  const code = errorCodeFor(action)
  await writeDesktopIconState(dataDir, {
    ...state,
    pending: null,
    lastError: code,
    lastErrorAt: new Date().toISOString(),
  })
  return { ok: false, code }
}

export async function applyPending({ dataDir, appPath, run = runCommand } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'apply') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  let meta
  try {
    meta = await readBundleMeta(appPath, run)
  } catch {
    return failPending(dataDir, state, 'apply')
  }
  try {
    if (!(await exists(paths.stageIcns)) || !(await exists(paths.stagePng))) {
      throw Object.assign(new Error('staged icon missing'), { code: 'DESKTOP_ICON_BUILD_FAILED' })
    }
    await ensureBackup(dataDir, meta)
    await replaceFile(paths.stageIcns, path.join(meta.resourcesDir, 'icon.icns'))
    await replaceFile(paths.stagePng, path.join(meta.resourcesDir, 'icon.png'))
    await run('/usr/bin/codesign', ['--force', '--sign', '-', meta.appPath])
    await writeDesktopIconState(dataDir, {
      ...state,
      installed: 'branded',
      appliedAt: new Date().toISOString(),
      appliedSource: state.pending.source,
      pending: null,
      lastError: null,
      lastErrorAt: null,
    })
    await refreshMacIconCache(meta.appPath, run)
    return { ok: true }
  } catch {
    try {
      const backup = await readBackupMeta(dataDir)
      if (backup && backup.version === meta.version) await restoreOriginals(dataDir, meta, backup)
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

export async function restorePending({ dataDir, appPath, run = runCommand } = {}) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== 'restore') return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  const paths = resolveDesktopIconPaths(dataDir)
  try {
    const meta = await readBundleMeta(appPath, run)
    const backup = await readBackupMeta(dataDir)
    if (!backup || backup.version !== meta.version || !(await exists(paths.backupComplete))) {
      throw new Error('backup unavailable')
    }
    await restoreOriginals(dataDir, meta, backup)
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
    await refreshMacIconCache(meta.appPath, run)
    return { ok: true }
  } catch {
    return failPending(dataDir, state, 'restore')
  }
}

export function defaultIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function waitForProcessExit(pid, {
  timeoutMs = 15 * 60 * 1000,
  pollMs = 500,
  sleep = defaultSleep,
  isAlive = defaultIsAlive,
} = {}) {
  if (!Number.isInteger(pid) || pid <= 1) return false
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (!isAlive(pid)) return true
    if (Date.now() >= deadline) return !isAlive(pid)
    await sleep(pollMs)
  }
}

export function parseCliArgs(argv) {
  if (!Array.isArray(argv) || argv.length === 0) return null
  const [action, ...rest] = argv
  const flags = {}
  for (let index = 0; index < rest.length; index += 1) {
    const item = rest[index]
    if (!item.startsWith('--')) continue
    const next = rest[index + 1]
    if (next === undefined || next.startsWith('--')) continue
    flags[item.slice(2)] = next
    index += 1
  }
  const parentPid = Number(flags['parent-pid'])
  return {
    action,
    appPath: flags.app || '',
    dataDir: flags['data-dir'] || '',
    parentPid: Number.isInteger(parentPid) ? parentPid : 0,
  }
}

async function clearTimedOutPending(dataDir, action) {
  const state = await readDesktopIconState(dataDir)
  if (!state.pending || state.pending.action !== action) return
  await writeDesktopIconState(dataDir, { ...state, pending: null })
}

export async function runHelper(argv, deps = {}) {
  const parsed = parseCliArgs(argv)
  if (!parsed || !['apply', 'restore'].includes(parsed.action) || !parsed.appPath || !parsed.dataDir) {
    return { ok: false }
  }
  if (deps.wait !== false) {
    const exited = await waitForProcessExit(parsed.parentPid, deps)
    if (!exited) {
      await clearTimedOutPending(parsed.dataDir, parsed.action)
      return { ok: false }
    }
  }
  const state = await readDesktopIconState(parsed.dataDir)
  if (!state.pending || state.pending.action !== parsed.action) return { ok: true, skipped: true }
  const input = { dataDir: parsed.dataDir, appPath: parsed.appPath, run: deps.run || runCommand }
  const platform = deps.platform || process.platform
  if (platform === 'win32') {
    return parsed.action === 'apply'
      ? applyWindowsPending(input)
      : restoreWindowsPending(input)
  }
  if (platform === 'linux') {
    return parsed.action === 'apply'
      ? applyLinuxPending(input)
      : restoreLinuxPending(input)
  }
  return parsed.action === 'apply' ? applyPending(input) : restorePending(input)
}

async function main() {
  try {
    await runHelper(process.argv.slice(2), { wait: true })
  } catch {
    const parsed = parseCliArgs(process.argv.slice(2))
    if (parsed?.dataDir && ['apply', 'restore'].includes(parsed.action)) {
      try {
        const state = await readDesktopIconState(parsed.dataDir)
        if (state.pending?.action === parsed.action) await failPending(parsed.dataDir, state, parsed.action)
      } catch { /* helper cannot recover */ }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main()
}
