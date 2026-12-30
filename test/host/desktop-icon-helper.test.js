import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import {
  applyPending,
  restorePending,
  runHelper,
  waitForProcessExit,
} from '../../src/host/desktop-icon/helper.js'
import { applyLinuxPending, restoreLinuxPending } from '../../src/host/desktop-icon/linux.js'
import { buildPngIconAssets } from '../../src/host/desktop-icon/png-icon.js'
import {
  readBackupMeta,
  readDesktopIconState,
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from '../../src/host/desktop-icon/state.js'
import { applyWindowsPending, restoreWindowsPending } from '../../src/host/desktop-icon/win.js'
import { buildPeFixture } from '../helpers/pe-fixture.js'

async function tempDir(prefix) {
  return mkdtemp(path.join(tmpdir(), prefix))
}

async function stageIcons(dataDir) {
  const result = await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir })
  assert.equal(result.ok, true)
  const paths = resolveDesktopIconPaths(dataDir)
  await mkdir(path.join(paths.stageDir), { recursive: true })
  await writeFile(paths.stageIcns, 'new-icns')
  await writeFile(paths.stagePng, await readFile(paths.stagePng))
  await writeFile(paths.stageIco, await readFile(paths.stageIco))
  return paths
}

function pendingState(action, source = 'src') {
  return {
    pending: {
      action,
      source: action === 'apply' ? source : null,
      startedAt: '2026-12-30T00:00:00.000Z',
      helperPid: null,
    },
  }
}

test('macOS helper applies, re-signs the outer bundle and restores exact originals', async () => {
  const root = await tempDir('dsh-helper-mac-')
  const dataDir = path.join(root, 'data')
  const appPath = path.join(root, 'Fake.app')
  try {
    const contents = path.join(appPath, 'Contents')
    await mkdir(path.join(contents, 'Resources'), { recursive: true })
    await mkdir(path.join(contents, 'MacOS'), { recursive: true })
    await mkdir(path.join(contents, '_CodeSignature'), { recursive: true })
    await writeFile(path.join(contents, 'Resources', 'icon.icns'), 'old-icns')
    await writeFile(path.join(contents, 'Resources', 'icon.png'), 'old-png')
    await writeFile(path.join(contents, 'Info.plist'), 'old-plist')
    await writeFile(path.join(contents, 'MacOS', 'FakeExec'), 'old-exe')
    await writeFile(path.join(contents, '_CodeSignature', 'CodeResources'), 'old-signature')
    const paths = await stageIcons(dataDir)
    const stagedPng = await readFile(paths.stagePng)
    await writeDesktopIconState(dataDir, pendingState('apply'))
    const calls = []
    const fakeRun = async (file, args) => {
      calls.push({ file, args })
      if (args.includes('CFBundleIdentifier')) return { stdout: 'com.deepseek.dsh\n' }
      if (args.includes('CFBundleExecutable')) return { stdout: 'FakeExec\n' }
      if (args.includes('CFBundleShortVersionString')) return { stdout: '0.4.0\n' }
      return { stdout: '' }
    }
    const applied = await applyPending({ dataDir, appPath, run: fakeRun })
    assert.deepEqual(applied, { ok: true })
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.icns'), 'utf8'), 'new-icns')
    assert.deepEqual(await readFile(path.join(contents, 'Resources', 'icon.png')), stagedPng)
    const signCall = calls.find((call) => call.file === '/usr/bin/codesign')
    assert.deepEqual(signCall.args, ['--force', '--sign', '-', appPath])
    assert.ok(calls.some((call) => call.file.endsWith('/lsregister') && call.args[0] === '-f'))
    assert.ok(calls.some((call) => call.file === '/usr/bin/touch' && call.args[0] === appPath))
    assert.ok(calls.some((call) => call.file === '/usr/bin/killall' && call.args[0] === 'Dock'))
    // The compatibility mode only swaps icon resources; the app name and
    // Info.plist must never be rewritten (it crashed DSH on macOS 27).
    assert.equal(await readFile(path.join(contents, 'Info.plist'), 'utf8'), 'old-plist')
    assert.equal(calls.some((call) => call.file === '/usr/bin/plutil' && call.args[0] === '-replace'), false)
    await assert.rejects(stat(path.join(paths.backupDir, 'Info.plist')))
    const state = await readDesktopIconState(dataDir)
    assert.equal(state.installed, 'branded')
    assert.equal(state.appliedSource, 'src')
    const backup = await readBackupMeta(dataDir)
    assert.equal(backup.platform, 'darwin')
    assert.equal(await readFile(path.join(paths.backupDir, 'icon.icns'), 'utf8'), 'old-icns')
    assert.equal(await readFile(path.join(paths.backupDir, 'main-executable'), 'utf8'), 'old-exe')
    assert.equal(await readFile(path.join(paths.backupDir, 'signature', 'CodeResources'), 'utf8'), 'old-signature')

    await writeDesktopIconState(dataDir, { ...state, pending: { action: 'restore', startedAt: 'now', helperPid: null } })
    const restored = await restorePending({ dataDir, appPath, run: fakeRun })
    assert.deepEqual(restored, { ok: true })
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.icns'), 'utf8'), 'old-icns')
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.png'), 'utf8'), 'old-png')
    assert.equal(await readFile(path.join(contents, 'Info.plist'), 'utf8'), 'old-plist')
    assert.equal(await readFile(path.join(contents, 'MacOS', 'FakeExec'), 'utf8'), 'old-exe')
    assert.equal(await readFile(path.join(contents, '_CodeSignature', 'CodeResources'), 'utf8'), 'old-signature')
    assert.equal((await readDesktopIconState(dataDir)).installed, 'default')
    await assert.rejects(stat(paths.backupDir))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('macOS helper rolls back when ad-hoc signing fails', async () => {
  const root = await tempDir('dsh-helper-mac-fail-')
  const dataDir = path.join(root, 'data')
  const appPath = path.join(root, 'Fake.app')
  try {
    const contents = path.join(appPath, 'Contents')
    await mkdir(path.join(contents, 'Resources'), { recursive: true })
    await mkdir(path.join(contents, 'MacOS'), { recursive: true })
    await mkdir(path.join(contents, '_CodeSignature'), { recursive: true })
    await writeFile(path.join(contents, 'Resources', 'icon.icns'), 'old-icns')
    await writeFile(path.join(contents, 'Resources', 'icon.png'), 'old-png')
    await writeFile(path.join(contents, 'Info.plist'), 'old-plist')
    await writeFile(path.join(contents, 'MacOS', 'FakeExec'), 'old-exe')
    await writeFile(path.join(contents, '_CodeSignature', 'CodeResources'), 'old-signature')
    await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir })
    await writeDesktopIconState(dataDir, pendingState('apply'))
    const fakeRun = async (file, args) => {
      if (args.includes('CFBundleIdentifier')) return { stdout: 'com.deepseek.dsh\n' }
      if (args.includes('CFBundleExecutable')) return { stdout: 'FakeExec\n' }
      if (args.includes('CFBundleShortVersionString')) return { stdout: '0.4.0\n' }
      if (file === '/usr/bin/codesign') throw new Error('sign failed')
      return { stdout: '' }
    }
    const result = await applyPending({ dataDir, appPath, run: fakeRun })
    assert.equal(result.ok, false)
    assert.equal(result.code, 'DESKTOP_ICON_APPLY_FAILED')
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.icns'), 'utf8'), 'old-icns')
    assert.equal(await readFile(path.join(contents, 'MacOS', 'FakeExec'), 'utf8'), 'old-exe')
    const state = await readDesktopIconState(dataDir)
    assert.equal(state.installed, 'default')
    assert.equal(state.lastError, 'DESKTOP_ICON_APPLY_FAILED')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('Windows helper patches the installer app resources and restores the signed original', async () => {
  const root = await tempDir('dsh-helper-win-')
  const dataDir = path.join(root, 'data')
  const installDir = path.join(root, 'DeepSeek Harness')
  const appPath = path.join(installDir, 'DeepSeek Harness.exe')
  try {
    const resources = path.join(installDir, 'resources')
    await mkdir(resources, { recursive: true })
    await writeFile(path.join(resources, 'app.asar'), 'asar')
    await writeFile(path.join(resources, 'app-update.yml'), 'provider: generic\nurl: https://download.deepseek.com/dsh-desk/feeds/windows-x64/\n')
    await writeFile(path.join(resources, 'icon.png'), 'old-png')
    await writeFile(path.join(resources, 'tray.ico'), 'old-tray')
    const original = buildPeFixture({ iconCount: 6, signed: true }).buffer
    await writeFile(appPath, original)
    const paths = await stageIcons(dataDir)
    await writeDesktopIconState(dataDir, pendingState('apply'))
    const applied = await applyWindowsPending({ dataDir, appPath })
    assert.deepEqual(applied, { ok: true })
    const patched = await readFile(appPath)
    assert.ok(patched.length < original.length)
    assert.notDeepEqual(patched, original)
    assert.deepEqual(await readFile(paths.stagePng), await readFile(path.join(resources, 'icon.png')))
    assert.deepEqual(await readFile(paths.stageIco), await readFile(path.join(resources, 'tray.ico')))
    const backup = await readBackupMeta(dataDir)
    assert.equal(backup.platform, 'win32')
    assert.equal(backup.hasTray, true)
    assert.deepEqual(await readFile(path.join(paths.backupDir, 'main-executable')), original)
    assert.equal((await readDesktopIconState(dataDir)).installed, 'branded')

    await writeDesktopIconState(dataDir, { ...(await readDesktopIconState(dataDir)), pending: { action: 'restore', startedAt: 'now', helperPid: null } })
    const restored = await restoreWindowsPending({ dataDir, appPath })
    assert.deepEqual(restored, { ok: true })
    assert.deepEqual(await readFile(appPath), original)
    assert.equal(await readFile(path.join(resources, 'icon.png'), 'utf8'), 'old-png')
    assert.equal(await readFile(path.join(resources, 'tray.ico'), 'utf8'), 'old-tray')
    assert.equal((await readDesktopIconState(dataDir)).installed, 'default')
    await assert.rejects(stat(paths.backupDir))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('Linux helper rewrites an unmanaged launcher entry and restores the DSH-managed one', async () => {
  const root = await tempDir('dsh-helper-linux-')
  const dataDir = path.join(root, 'data')
  const homeDir = path.join(root, 'home')
  const dataHome = path.join(root, 'xdg')
  const env = { XDG_DATA_HOME: dataHome }
  const appPath = path.join(root, 'dsh-latest-linux-x64.AppImage')
  try {
    const applications = path.join(dataHome, 'applications')
    const pixmaps = path.join(dataHome, 'pixmaps')
    await mkdir(applications, { recursive: true })
    await mkdir(pixmaps, { recursive: true })
    const entryPath = path.join(applications, 'deepseek-harness.desktop')
    const pixmapPath = path.join(pixmaps, 'deepseek-harness.png')
    const originalEntry = [
      '[Desktop Entry]',
      'Name=DeepSeek Harness',
      'Exec=/usr/bin/env -- "/home/user/.local/share/deepseek-harness/launch" %u',
      `Icon=${pixmapPath}`,
      'Type=Application',
      'X-DeepSeek-Harness-Managed=true',
      '',
    ].join('\n')
    await writeFile(entryPath, originalEntry)
    await writeFile(pixmapPath, 'old-pixmap')
    await writeFile(appPath, 'appimage')
    const paths = await stageIcons(dataDir)
    const stagedPng = await readFile(paths.stagePng)
    await writeDesktopIconState(dataDir, pendingState('apply'))
    const applied = await applyLinuxPending({ dataDir, appPath, env, homeDir })
    assert.deepEqual(applied, { ok: true })
    const entry = await readFile(entryPath, 'utf8')
    assert.ok(entry.includes('X-DeepSeek-Harness-Customized=true'))
    assert.ok(!entry.includes('X-DeepSeek-Harness-Managed=true'))
    assert.ok(entry.includes(`Icon=${pixmapPath}`))
    assert.deepEqual(await readFile(pixmapPath), stagedPng)
    const backup = await readBackupMeta(dataDir)
    assert.equal(backup.platform, 'linux')
    assert.equal((await readDesktopIconState(dataDir)).installed, 'branded')

    await writeDesktopIconState(dataDir, { ...(await readDesktopIconState(dataDir)), pending: { action: 'restore', startedAt: 'now', helperPid: null } })
    const restored = await restoreLinuxPending({ dataDir, appPath, env, homeDir })
    assert.deepEqual(restored, { ok: true })
    assert.equal(await readFile(entryPath, 'utf8'), originalEntry)
    assert.equal(await readFile(pixmapPath, 'utf8'), 'old-pixmap')
    assert.equal((await readDesktopIconState(dataDir)).installed, 'default')
    await assert.rejects(stat(paths.backupDir))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('helper waits for the parent process to exit and dispatches by platform', async () => {
  let alive = true
  const exited = await waitForProcessExit(123, {
    timeoutMs: 100,
    pollMs: 1,
    isAlive: () => alive,
    sleep: async () => { alive = false },
  })
  assert.equal(exited, true)
  const missed = await waitForProcessExit(123, {
    timeoutMs: 5,
    pollMs: 1,
    isAlive: () => true,
    sleep: async () => {},
  })
  assert.equal(missed, false)
  const result = await runHelper(['unknown'], { wait: false })
  assert.deepEqual(result, { ok: false })
})
