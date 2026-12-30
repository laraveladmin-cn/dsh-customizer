import { spawn } from 'node:child_process'
import { constants as fsConstants } from 'node:fs'
import { access } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { MAX_IMAGE_BYTES } from '../../shared/constants.js'
import { usableImageRef } from '../../shared/branding.js'
import {
  appBundleFromExecPath,
  canStartDesktopIconAction,
  desktopIconMode,
  isSupportedBundleId,
} from '../../shared/desktop-icon.js'
import { validateManualUrl, validateServerImageUrl } from '../../shared/url-policy.js'
import { readAsset } from '../asset-service.js'
import { HttpError } from '../http.js'
import { buildMacIconAssets } from './mac-assets.js'
import { buildPngIconAssets } from './png-icon.js'
import { runCommand } from './run.js'
import {
  readBackupMeta,
  readDesktopIconState,
  writeDesktopIconState,
} from './state.js'
import { validateDesktopLogoBytes } from './logo-bytes.js'
import { verifyLinuxApp } from './linux.js'
import { verifyWindowsApp } from './win.js'

const SYSTEM_TOOLS = ['/usr/bin/sips', '/usr/bin/iconutil', '/usr/bin/codesign', '/usr/bin/plutil']

function defaultIsAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function sourceKeyOf(ref) {
  return ref ? createHash('sha256').update(ref).digest('hex').slice(0, 16) : null
}

async function readLimitedBody(response, limit) {
  const body = response.body
  if (!body || typeof body.getReader !== 'function') {
    const buffer = new Uint8Array(await response.arrayBuffer())
    if (buffer.length > limit) throw Object.assign(new Error('too large'), { code: 'DESKTOP_ICON_LOGO_INVALID' })
    return buffer
  }
  const reader = body.getReader()
  const chunks = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      await reader.cancel().catch(() => {})
      throw Object.assign(new Error('too large'), { code: 'DESKTOP_ICON_LOGO_INVALID' })
    }
    chunks.push(value)
  }
  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

/** Host service for the explicit macOS Desktop app-icon compatibility mode. */
export function createDesktopIconService({
  dataDir,
  getState,
  fetchImpl = fetch,
  logger = console,
  platform = process.platform,
  execPath = process.execPath,
  env = process.env,
  homeDir = homedir(),
  parentPid = process.ppid,
  accessImpl = access,
  run = runCommand,
  buildAssets,
  spawnImpl = spawn,
  helperPath = fileURLToPath(new URL('./helper.js', import.meta.url)),
  isProcessAlive = defaultIsAlive,
  killImpl = process.kill.bind(process),
  now = () => new Date(),
  fetchTimeoutMs = 10_000,
} = {}) {
  const buildIconAssets = buildAssets || (platform === 'darwin' ? buildMacIconAssets : buildPngIconAssets)

  async function probeEnvironment() {
    if (platform === 'win32') {
      let meta
      try {
        meta = await verifyWindowsApp(execPath)
      } catch {
        return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
      }
      const writableTargets = [meta.exePath, meta.resourcesDir, meta.iconPngPath]
      if (meta.hasTray) writableTargets.push(meta.trayIcoPath)
      for (const target of writableTargets) {
        try {
          await accessImpl(target, fsConstants.W_OK)
        } catch {
          return { ok: false, reason: 'DESKTOP_ICON_APP_NOT_WRITABLE' }
        }
      }
      return { ok: true, platform: 'win32', appPath: meta.exePath, version: meta.version }
    }
    if (platform === 'linux') {
      const appPath = String(env?.APPIMAGE || '').trim()
      if (!appPath) return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
      let meta
      try {
        meta = await verifyLinuxApp(appPath, { env, homeDir })
      } catch {
        return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
      }
      try {
        await accessImpl(meta.paths.entryPath, fsConstants.W_OK)
        await accessImpl(path.dirname(meta.paths.entryPath), fsConstants.W_OK)
      } catch {
        return { ok: false, reason: 'DESKTOP_ICON_APP_NOT_WRITABLE' }
      }
      return { ok: true, platform: 'linux', appPath, version: '' }
    }
    if (platform !== 'darwin') return { ok: false, reason: 'DESKTOP_ICON_UNSUPPORTED_PLATFORM' }
    const appPath = appBundleFromExecPath(execPath, platform)
    if (!appPath) return { ok: false, reason: 'DESKTOP_ICON_DESKTOP_ONLY' }
    try {
      await accessImpl(appPath, fsConstants.R_OK)
    } catch {
      return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
    }
    for (const tool of SYSTEM_TOOLS) {
      try {
        await accessImpl(tool, fsConstants.X_OK)
      } catch {
        return { ok: false, reason: 'DESKTOP_ICON_TOOLS_MISSING' }
      }
    }
    let version = ''
    try {
      const plist = path.join(appPath, 'Contents', 'Info.plist')
      const id = await run('/usr/bin/plutil', ['-extract', 'CFBundleIdentifier', 'raw', '-o', '-', plist])
      if (!isSupportedBundleId(id?.stdout)) return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
      const versionResult = await run('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', plist])
      version = String(versionResult?.stdout || '').trim()
    } catch {
      return { ok: false, reason: 'DESKTOP_ICON_APP_UNSUPPORTED' }
    }
    for (const target of ['Contents', 'Contents/Resources', 'Contents/MacOS']) {
      try {
        await accessImpl(path.join(appPath, target), fsConstants.W_OK)
      } catch {
        return { ok: false, reason: 'DESKTOP_ICON_APP_NOT_WRITABLE' }
      }
    }
    return { ok: true, platform: 'darwin', appPath, version }
  }

  async function readBrandContext(provided) {
    let data = provided
    if (data === undefined) {
      try {
        data = await getState('')
      } catch {
        data = null
      }
    }
    const configured = Boolean(data?.effective?.configured && data?.effective?.config)
    const config = data?.config || {}
    const logo = configured ? data.effective.config.branding?.logo : null
    const ref = usableImageRef(logo?.light) || usableImageRef(logo?.dark)
    return { configured, ref, config, sourceKey: sourceKeyOf(ref) }
  }

  async function cancelPendingApplyIfMismatch(state, context) {
    if (!state.pending || state.pending.action !== 'apply') return state
    if (context.configured && context.ref && context.sourceKey === state.pending.source) return state
    const pid = state.pending.helperPid
    if (Number.isInteger(pid) && pid > 1) {
      try { killImpl(pid) } catch { /* helper already exited */ }
    }
    const latest = await readDesktopIconState(dataDir)
    if (latest.pending
      && latest.pending.action === 'apply'
      && latest.pending.startedAt === state.pending.startedAt) {
      return writeDesktopIconState(dataDir, { ...latest, pending: null })
    }
    return latest
  }

  async function fetchRemoteLogo(ref, config) {
    let url
    if (config.serviceUrl) {
      const checked = validateServerImageUrl(ref, {
        serviceUrl: config.serviceUrl,
        trustedOrigins: Array.isArray(config.trustedOrigins) ? config.trustedOrigins : [],
        required: true,
      })
      if (!checked.ok) throw new HttpError(400, 'DESKTOP_ICON_LOGO_INVALID')
      url = checked.url
    } else {
      const checked = validateManualUrl(ref)
      if (!checked.ok || !checked.url) throw new HttpError(400, 'DESKTOP_ICON_LOGO_INVALID')
      url = checked.url
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), fetchTimeoutMs)
    timer.unref?.()
    try {
      const response = await fetchImpl(url.href, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { accept: 'image/png,image/jpeg,image/webp' },
      })
      if (!response || response.status !== 200) throw new Error('logo fetch failed')
      const declared = Number(response.headers?.get?.('content-length'))
      if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
        throw Object.assign(new Error('logo too large'), { code: 'DESKTOP_ICON_LOGO_INVALID' })
      }
      return await readLimitedBody(response, MAX_IMAGE_BYTES)
    } catch (error) {
      if (error instanceof HttpError) throw error
      if (error?.code === 'DESKTOP_ICON_LOGO_INVALID') throw new HttpError(400, 'DESKTOP_ICON_LOGO_INVALID')
      throw new HttpError(400, 'DESKTOP_ICON_LOGO_FETCH_FAILED')
    } finally {
      clearTimeout(timer)
    }
  }

  async function loadLogoBytes(context) {
    const match = /^asset:([a-f0-9]{64})$/.exec(context.ref)
    let bytes
    if (match) {
      const asset = await readAsset(dataDir, match[1])
      if (!asset) throw new HttpError(400, 'DESKTOP_ICON_LOGO_MISSING')
      bytes = asset.bytes
    } else {
      bytes = await fetchRemoteLogo(context.ref, context.config)
    }
    if (!validateDesktopLogoBytes(bytes, { allowSvg: platform === 'darwin' }).ok) {
      throw new HttpError(400, 'DESKTOP_ICON_LOGO_INVALID')
    }
    return bytes
  }

  async function getStatus() {
    let state = await readDesktopIconState(dataDir)
    if (state.pending && state.pending.helperPid && !isProcessAlive(state.pending.helperPid)) {
      const code = state.pending.action === 'restore' ? 'DESKTOP_ICON_RESTORE_FAILED' : 'DESKTOP_ICON_APPLY_FAILED'
      state = await writeDesktopIconState(dataDir, {
        ...state,
        pending: null,
        lastError: code,
        lastErrorAt: now().toISOString(),
      })
    }
    const probe = await probeEnvironment()
    const context = await readBrandContext()
    state = await cancelPendingApplyIfMismatch(state, context)
    let effectiveInstalled = state.installed
    if (probe.ok && effectiveInstalled === 'branded') {
      const backup = await readBackupMeta(dataDir)
      const versionMatches = probe.platform === 'linux' || backup?.version === probe.version
      if (!backup || backup.platform !== probe.platform || !versionMatches) effectiveInstalled = 'default'
    }
    const effectiveState = {
      ...state,
      installed: effectiveInstalled,
      appliedAt: effectiveInstalled === 'branded' ? state.appliedAt : null,
      appliedSource: effectiveInstalled === 'branded' ? state.appliedSource : null,
    }
    const mode = desktopIconMode(effectiveState)
    return {
      platform,
      supported: probe.ok,
      reason: probe.ok ? null : probe.reason,
      configured: context.configured,
      hasLogo: Boolean(context.ref),
      mode,
      canApply: probe.ok && context.configured && Boolean(context.ref) && canStartDesktopIconAction(effectiveState, 'apply'),
      canRestore: probe.ok && canStartDesktopIconAction(effectiveState, 'restore'),
      canCancel: Boolean(state.pending),
      upToDate: mode === 'applied' && state.appliedSource === context.sourceKey,
      lastError: state.lastError,
      appliedAt: effectiveInstalled === 'branded' ? state.appliedAt : null,
      pending: state.pending ? { action: state.pending.action, startedAt: state.pending.startedAt } : null,
    }
  }

  async function reconcileConfiguration(stateData) {
    const state = await readDesktopIconState(dataDir)
    if (!state.pending || state.pending.action !== 'apply') return { canceled: false }
    const context = await readBrandContext(stateData)
    const next = await cancelPendingApplyIfMismatch(state, context)
    return { canceled: Boolean(next.pending === null) }
  }

  async function scheduleHelper(action, probe, state, source) {
    const startedAt = now().toISOString()
    const pending = { action, source: action === 'apply' ? source : null, startedAt, helperPid: null }
    const pendingState = await writeDesktopIconState(dataDir, { ...state, pending })
    let child
    try {
      child = spawnImpl(execPath, [
        helperPath,
        action,
        '--app', probe.appPath,
        '--data-dir', dataDir,
        '--parent-pid', String(parentPid),
      ], {
        detached: true,
        stdio: 'ignore',
        cwd: dataDir,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      })
    } catch {
      child = null
    }
    if (!child || !Number.isInteger(child.pid)) {
      await writeDesktopIconState(dataDir, {
        ...pendingState,
        pending: null,
        lastError: 'DESKTOP_ICON_HELPER_FAILED',
        lastErrorAt: now().toISOString(),
      })
      throw new HttpError(500, 'DESKTOP_ICON_HELPER_FAILED')
    }
    child.on?.('error', () => {})
    child.unref?.()
    await writeDesktopIconState(dataDir, {
      ...pendingState,
      pending: { ...pending, helperPid: child.pid },
    })
  }

  async function apply() {
    const state = await readDesktopIconState(dataDir)
    if (state.pending) throw new HttpError(409, 'DESKTOP_ICON_ALREADY_PENDING')
    const probe = await probeEnvironment()
    if (!probe.ok) throw new HttpError(400, probe.reason)
    const context = await readBrandContext()
    if (!context.configured) throw new HttpError(400, 'DESKTOP_ICON_CONFIG_REQUIRED')
    if (!context.ref) throw new HttpError(400, 'DESKTOP_ICON_LOGO_MISSING')
    const logoBytes = await loadLogoBytes(context)
    let built
    try {
      built = await buildIconAssets({ logoBytes, dataDir, run })
    } catch {
      built = { ok: false, code: 'DESKTOP_ICON_BUILD_FAILED' }
    }
    if (!built?.ok) throw new HttpError(400, built?.code || 'DESKTOP_ICON_BUILD_FAILED')
    await scheduleHelper('apply', probe, state, context.sourceKey)
    return getStatus()
  }

  async function restore() {
    const state = await readDesktopIconState(dataDir)
    if (state.pending) throw new HttpError(409, 'DESKTOP_ICON_ALREADY_PENDING')
    const probe = await probeEnvironment()
    if (!probe.ok) throw new HttpError(400, probe.reason)
    const backup = await readBackupMeta(dataDir)
    const versionMatches = probe.platform === 'linux' || backup?.version === probe.version
    if (state.installed !== 'branded' || !backup || backup.platform !== probe.platform || !versionMatches) {
      throw new HttpError(409, 'DESKTOP_ICON_NOT_APPLIED')
    }
    await scheduleHelper('restore', probe, state, null)
    return getStatus()
  }

  async function cancel() {
    const state = await readDesktopIconState(dataDir)
    if (!state.pending) throw new HttpError(409, 'DESKTOP_ICON_CANCEL_UNAVAILABLE')
    const pid = state.pending.helperPid
    if (Number.isInteger(pid) && pid > 1) {
      try { killImpl(pid) } catch { /* helper already exited */ }
    }
    const latest = await readDesktopIconState(dataDir)
    if (latest.pending && latest.pending.action === state.pending.action && latest.pending.startedAt === state.pending.startedAt) {
      await writeDesktopIconState(dataDir, { ...latest, pending: null })
    }
    return getStatus()
  }

  return { getStatus, apply, restore, cancel, reconcileConfiguration, probeEnvironment }
}
