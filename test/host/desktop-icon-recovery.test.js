import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { applyPending } from '../../src/host/desktop-icon/helper.js'
import { buildPngIconAssets } from '../../src/host/desktop-icon/png-icon.js'
import { restoreDesktopIconFromBackup } from '../../src/host/desktop-icon/recovery.js'
import {
  resolveDesktopIconPaths,
  writeDesktopIconState,
} from '../../src/host/desktop-icon/state.js'
import { applyWindowsPending } from '../../src/host/desktop-icon/win.js'
import { buildPeFixture } from '../helpers/pe-fixture.js'

async function tempDir(prefix) {
  return mkdtemp(path.join(tmpdir(), prefix))
}

test('offline recovery restores a macOS backup when the settings page is unavailable', async () => {
  const root = await tempDir('dsh-recovery-mac-')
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
    const paths = resolveDesktopIconPaths(dataDir)
    await writeFile(paths.stageIcns, 'new-icns')
    await writeDesktopIconState(dataDir, {
      pending: { action: 'apply', source: 'src', startedAt: 'now', helperPid: null },
    })
    const fakeRun = async (file, args) => {
      if (args.includes('CFBundleIdentifier')) return { stdout: 'com.deepseek.dsh\n' }
      if (args.includes('CFBundleExecutable')) return { stdout: 'FakeExec\n' }
      if (args.includes('CFBundleShortVersionString')) return { stdout: '0.4.0\n' }
      return { stdout: '' }
    }
    assert.deepEqual(await applyPending({ dataDir, appPath, run: fakeRun }), { ok: true })
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.icns'), 'utf8'), 'new-icns')

    const restored = await restoreDesktopIconFromBackup({ dataDir, appPath, platform: 'darwin', run: fakeRun })
    assert.deepEqual(restored, { ok: true })
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.icns'), 'utf8'), 'old-icns')
    assert.equal(await readFile(path.join(contents, 'Resources', 'icon.png'), 'utf8'), 'old-png')
    assert.equal(await readFile(path.join(contents, 'MacOS', 'FakeExec'), 'utf8'), 'old-exe')
    assert.equal(await readFile(path.join(contents, '_CodeSignature', 'CodeResources'), 'utf8'), 'old-signature')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('offline recovery restores the signed Windows executable without running DSH', async () => {
  const root = await tempDir('dsh-recovery-win-')
  const dataDir = path.join(root, 'data')
  const installDir = path.join(root, 'DeepSeek Harness')
  const appPath = path.join(installDir, 'DeepSeek Harness.exe')
  try {
    const resources = path.join(installDir, 'resources')
    await mkdir(resources, { recursive: true })
    await writeFile(path.join(resources, 'app.asar'), 'asar')
    await writeFile(path.join(resources, 'app-update.yml'), 'url: https://download.deepseek.com/dsh-desk/feeds/windows-x64/\n')
    await writeFile(path.join(resources, 'icon.png'), 'old-png')
    await writeFile(path.join(resources, 'tray.ico'), 'old-tray')
    const original = buildPeFixture({ iconCount: 6, signed: true }).buffer
    await writeFile(appPath, original)
    await buildPngIconAssets({ logoBytes: await readFile('test/fixtures/logo.png'), dataDir })
    await writeDesktopIconState(dataDir, {
      pending: { action: 'apply', source: 'src', startedAt: 'now', helperPid: null },
    })
    assert.deepEqual(await applyWindowsPending({ dataDir, appPath }), { ok: true })
    assert.notDeepEqual(await readFile(appPath), original)
    const restored = await restoreDesktopIconFromBackup({ dataDir, appPath, platform: 'win32' })
    assert.deepEqual(restored, { ok: true })
    assert.deepEqual(await readFile(appPath), original)
    assert.equal(await readFile(path.join(resources, 'icon.png'), 'utf8'), 'old-png')
    assert.equal(await readFile(path.join(resources, 'tray.ico'), 'utf8'), 'old-tray')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('offline recovery reports when no backup exists', async () => {
  const root = await tempDir('dsh-recovery-empty-')
  try {
    const result = await restoreDesktopIconFromBackup({ dataDir: root, appPath: '/missing.app', platform: 'darwin' })
    assert.deepEqual(result, { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
