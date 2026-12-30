import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createDesktopIconService } from '../../src/host/desktop-icon/service.js'
import {
  readDesktopIconState,
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from '../../src/host/desktop-icon/state.js'

async function tempDir(prefix) {
  return mkdtemp(path.join(tmpdir(), prefix))
}

const LOGO_URL = 'https://cdn.example.test/logo.png'

function manualState(logoLight = LOGO_URL) {
  return {
    config: { serviceUrl: '', trustedOrigins: [] },
    effective: {
      source: 'manual',
      configured: true,
      config: { branding: { name: { default: 'HyperfAdmin' }, logo: logoLight ? { light: logoLight } : {} } },
    },
  }
}

function unconfiguredState() {
  return {
    config: { serviceUrl: '', trustedOrigins: [] },
    effective: { source: 'manual', configured: false, config: null },
  }
}

function macProbeRun() {
  return async (_file, args) => {
    if (args.includes('CFBundleIdentifier')) return { stdout: 'com.deepseek.dsh\n' }
    if (args.includes('CFBundleShortVersionString')) return { stdout: '0.4.0\n' }
    return { stdout: '' }
  }
}

test('unsupported platforms report a stable reason and cannot apply', async () => {
  const dataDir = await tempDir('dsh-service-platform-')
  try {
    const service = createDesktopIconService({
      dataDir,
      platform: 'freebsd',
      getState: async () => manualState(),
    })
    const status = await service.getStatus()
    assert.equal(status.supported, false)
    assert.equal(status.reason, 'DESKTOP_ICON_UNSUPPORTED_PLATFORM')
    assert.equal(status.canApply, false)
    assert.equal(status.canRestore, false)
    await assert.rejects(service.apply(), (error) => error.code === 'DESKTOP_ICON_UNSUPPORTED_PLATFORM')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('macOS service prepares assets, schedules the detached helper and cancels cleanly', async () => {
  const dataDir = await tempDir('dsh-service-mac-')
  try {
    const logoBytes = await readFile('test/fixtures/logo.png')
    const spawnCalls = []
    const killed = []
    const built = []
    const service = createDesktopIconService({
      dataDir,
      platform: 'darwin',
      execPath: '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness',
      parentPid: 999,
      accessImpl: async () => {},
      run: macProbeRun(),
      getState: async () => manualState(),
      fetchImpl: async () => new Response(logoBytes, {
        status: 200,
        headers: { 'content-length': String(logoBytes.length) },
      }),
      buildAssets: async (input) => {
        built.push(input)
        return { ok: true }
      },
      spawnImpl: (file, args, options) => {
        spawnCalls.push({ file, args, options })
        return { pid: 4242, unref() {}, on() {} }
      },
      helperPath: '/plugin/helper.js',
      isProcessAlive: (pid) => pid === 4242,
      killImpl: (pid) => killed.push(pid),
      now: () => new Date('2026-12-30T00:00:00.000Z'),
    })
    const initial = await service.getStatus()
    assert.equal(initial.supported, true)
    assert.equal(initial.hasLogo, true)
    assert.equal(initial.mode, 'default')
    assert.equal(initial.canApply, true)
    assert.equal(initial.canRestore, false)

    const pending = await service.apply()
    assert.equal(pending.mode, 'pendingApply')
    assert.equal(pending.pending.action, 'apply')
    assert.equal(pending.canCancel, true)
    assert.equal(pending.canApply, false)
    assert.equal(built.length, 1)
    assert.deepEqual(Buffer.from(built[0].logoBytes), logoBytes)
    assert.equal(spawnCalls.length, 1)
    assert.equal(spawnCalls[0].file, '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness')
    assert.deepEqual(spawnCalls[0].args, [
      '/plugin/helper.js', 'apply', '--app', '/Applications/DeepSeek Harness.app',
      '--data-dir', dataDir, '--parent-pid', '999',
    ])
    assert.equal(spawnCalls[0].options.detached, true)
    assert.equal(spawnCalls[0].options.env.ELECTRON_RUN_AS_NODE, '1')
    assert.equal((await readDesktopIconState(dataDir)).pending.helperPid, 4242)
    await assert.rejects(service.apply(), (error) => error.code === 'DESKTOP_ICON_ALREADY_PENDING')
    await assert.rejects(service.restore(), (error) => error.code === 'DESKTOP_ICON_ALREADY_PENDING')

    const cancelled = await service.cancel()
    assert.deepEqual(killed, [4242])
    assert.equal(cancelled.mode, 'default')
    assert.equal(cancelled.canApply, true)
    await assert.rejects(service.restore(), (error) => error.code === 'DESKTOP_ICON_NOT_APPLIED')
    await assert.rejects(service.cancel(), (error) => error.code === 'DESKTOP_ICON_CANCEL_UNAVAILABLE')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('applied state exposes restore and schedules the restore helper', async () => {
  const dataDir = await tempDir('dsh-service-restore-')
  try {
    const spawnCalls = []
    const service = createDesktopIconService({
      dataDir,
      platform: 'darwin',
      execPath: '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness',
      parentPid: 999,
      accessImpl: async () => {},
      run: macProbeRun(),
      getState: async () => manualState(),
      buildAssets: async () => ({ ok: true }),
      spawnImpl: (file, args, options) => {
        spawnCalls.push({ file, args, options })
        return { pid: 5151, unref() {}, on() {} }
      },
      helperPath: '/plugin/helper.js',
      isProcessAlive: () => true,
    })
    const paths = resolveDesktopIconPaths(dataDir)
    await mkdir(paths.backupDir, { recursive: true })
    await writeFile(paths.backupMeta, JSON.stringify({
      platform: 'darwin', version: '0.4.0', executable: 'DeepSeek Harness', hasIconPng: true,
    }))
    await writeFile(paths.backupComplete, 'ok')
    await writeDesktopIconState(dataDir, {
      installed: 'branded',
      appliedAt: '2026-12-30T00:00:00.000Z',
      appliedSource: 'old-source',
    })
    const status = await service.getStatus()
    assert.equal(status.mode, 'applied')
    assert.equal(status.upToDate, false)
    assert.equal(status.canRestore, true)
    const pending = await service.restore()
    assert.equal(pending.mode, 'pendingRestore')
    assert.equal(spawnCalls[0].args[1], 'restore')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('remote Logo fetch failures and missing Logos surface stable codes', async () => {
  const dataDir = await tempDir('dsh-service-logo-')
  try {
    const base = {
      dataDir,
      platform: 'darwin',
      execPath: '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness',
      accessImpl: async () => {},
      run: macProbeRun(),
      buildAssets: async () => ({ ok: true }),
      spawnImpl: () => ({ pid: 1, unref() {}, on() {} }),
      helperPath: '/plugin/helper.js',
    }
    const missing = createDesktopIconService({ ...base, getState: async () => manualState('') })
    const missingStatus = await missing.getStatus()
    assert.equal(missingStatus.hasLogo, false)
    assert.equal(missingStatus.canApply, false)
    await assert.rejects(missing.apply(), (error) => error.code === 'DESKTOP_ICON_LOGO_MISSING')

    const failing = createDesktopIconService({
      ...base,
      getState: async () => manualState(),
      fetchImpl: async () => new Response('nope', { status: 500 }),
    })
    await assert.rejects(failing.apply(), (error) => error.code === 'DESKTOP_ICON_LOGO_FETCH_FAILED')
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})

test('Windows and Linux Desktop contexts are detected as supported when writable', async () => {
  const root = await tempDir('dsh-service-platforms-')
  try {
    const winDir = path.join(root, 'win')
    const resources = path.join(winDir, 'resources')
    await mkdir(resources, { recursive: true })
    await writeFile(path.join(resources, 'app.asar'), 'asar')
    await writeFile(path.join(resources, 'app-update.yml'), 'url: https://download.deepseek.com/dsh-desk/feeds/win-x64/\n')
    await writeFile(path.join(resources, 'icon.png'), 'png')
    await writeFile(path.join(resources, 'tray.ico'), 'ico')
    const exePath = path.join(winDir, 'DeepSeek Harness.exe')
    await writeFile(exePath, 'exe')
    const winData = path.join(root, 'win-data')
    const windows = createDesktopIconService({
      dataDir: winData,
      platform: 'win32',
      execPath: exePath,
      accessImpl: async () => {},
      getState: async () => manualState(),
    })
    const winStatus = await windows.getStatus()
    assert.equal(winStatus.platform, 'win32')
    assert.equal(winStatus.supported, true)
    assert.equal(winStatus.canApply, true)

    const xdg = path.join(root, 'xdg')
    await mkdir(path.join(xdg, 'applications'), { recursive: true })
    const entryPath = path.join(xdg, 'applications', 'deepseek-harness.desktop')
    await writeFile(entryPath, '[Desktop Entry]\nIcon=/tmp/deepseek-harness.png\nX-DeepSeek-Harness-Managed=true\n')
    const appImage = path.join(root, 'dsh-latest-linux-x64.AppImage')
    await writeFile(appImage, 'appimage')
    const linuxData = path.join(root, 'linux-data')
    const linux = createDesktopIconService({
      dataDir: linuxData,
      platform: 'linux',
      execPath: '/tmp/.mount_dsh/dsh',
      env: { XDG_DATA_HOME: xdg, APPIMAGE: appImage },
      homeDir: root,
      accessImpl: async () => {},
      getState: async () => manualState(),
    })
    const linuxStatus = await linux.getStatus()
    assert.equal(linuxStatus.platform, 'linux')
    assert.equal(linuxStatus.supported, true)
    assert.equal(linuxStatus.canApply, true)

    const unsupported = createDesktopIconService({
      dataDir: path.join(root, 'linux-bad'),
      platform: 'linux',
      execPath: '/usr/bin/dsh',
      env: {},
      homeDir: root,
      accessImpl: async () => {},
      getState: async () => manualState(),
    })
    assert.equal((await unsupported.getStatus()).reason, 'DESKTOP_ICON_APP_UNSUPPORTED')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('desktop icon apply requires an active configured brand and cancels a stale pending apply', async () => {
  const dataDir = await tempDir('dsh-service-gating-')
  try {
    let current = unconfiguredState()
    const killed = []
    const spawnCalls = []
    const logoBytes = await readFile('test/fixtures/logo.png')
    const service = createDesktopIconService({
      dataDir,
      platform: 'darwin',
      execPath: '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness',
      accessImpl: async () => {},
      run: macProbeRun(),
      getState: async () => current,
      fetchImpl: async () => new Response(logoBytes, {
        status: 200,
        headers: { 'content-length': String(logoBytes.length) },
      }),
      buildAssets: async () => ({ ok: true }),
      spawnImpl: () => {
        spawnCalls.push(true)
        return { pid: 7777, unref() {}, on() {} }
      },
      helperPath: '/plugin/helper.js',
      isProcessAlive: () => true,
      killImpl: (pid) => killed.push(pid),
    })
    const unconfigured = await service.getStatus()
    assert.equal(unconfigured.configured, false)
    assert.equal(unconfigured.canApply, false)
    await assert.rejects(service.apply(), (error) => error.code === 'DESKTOP_ICON_CONFIG_REQUIRED')
    assert.equal(spawnCalls.length, 0)

    current = manualState()
    const configured = await service.getStatus()
    assert.equal(configured.configured, true)
    assert.equal(configured.canApply, true)
    const pending = await service.apply()
    assert.equal(pending.mode, 'pendingApply')

    current = manualState('https://cdn.example.test/changed.png')
    const reconciled = await service.reconcileConfiguration()
    assert.deepEqual(reconciled, { canceled: true })
    assert.deepEqual(killed, [7777])
    const afterChange = await service.getStatus()
    assert.equal(afterChange.mode, 'default')
    assert.equal(afterChange.canCancel, false)
    assert.equal(afterChange.configured, true)
    assert.equal(afterChange.canApply, true)

    current = manualState()
    assert.equal((await service.apply()).mode, 'pendingApply')
    current = unconfiguredState()
    const removed = await service.getStatus()
    assert.equal(removed.configured, false)
    assert.equal(removed.mode, 'default')
    assert.equal(removed.canCancel, false)
    assert.equal(removed.canApply, false)
    assert.deepEqual(killed, [7777, 7777])
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})


test('macOS service accepts a safe remote SVG Logo for desktop icon generation', async () => {
  const dataDir = await tempDir('dsh-service-svg-')
  try {
    const svgBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g"><stop stop-color="#123456"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>')
    const built = []
    const service = createDesktopIconService({
      dataDir,
      platform: 'darwin',
      execPath: '/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness',
      parentPid: 999,
      accessImpl: async () => {},
      run: macProbeRun(),
      getState: async () => manualState('https://cdn.example.test/logo.svg'),
      fetchImpl: async () => new Response(svgBytes, { status: 200 }),
      buildAssets: async (input) => { built.push(input); return { ok: true } },
      spawnImpl: () => ({ pid: 8888, unref() {}, on() {} }),
      helperPath: '/plugin/helper.js',
      isProcessAlive: () => true,
    })
    const result = await service.apply()
    assert.equal(result.mode, 'pendingApply')
    assert.deepEqual(Buffer.from(built[0].logoBytes), svgBytes)
  } finally {
    await rm(dataDir, { recursive: true, force: true })
  }
})
