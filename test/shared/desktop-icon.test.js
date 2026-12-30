import test from 'node:test'
import assert from 'node:assert/strict'

import {
  appBundleFromExecPath,
  canStartDesktopIconAction,
  defaultDesktopIconState,
  desktopIconMode,
  isSupportedBundleId,
  normalizeDesktopIconState,
} from '../../src/shared/desktop-icon.js'

test('macOS app bundle is resolved from the Electron executable path', () => {
  assert.equal(
    appBundleFromExecPath('/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness', 'darwin'),
    '/Applications/DeepSeek Harness.app',
  )
  assert.equal(appBundleFromExecPath('/Users/me/Foo.app', 'darwin'), '/Users/me/Foo.app')
  assert.equal(appBundleFromExecPath('/usr/local/bin/node', 'darwin'), '')
  assert.equal(appBundleFromExecPath('/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness', 'linux'), '')
  assert.equal(appBundleFromExecPath('C:\\Program Files\\DSH\\DSH.exe', 'win32'), '')
})

test('desktop icon state normalizes malformed documents to a safe default', () => {
  const empty = defaultDesktopIconState()
  assert.equal(empty.installed, 'default')
  assert.equal(empty.pending, null)
  assert.equal(empty.lastError, null)
  const normalized = normalizeDesktopIconState({
    installed: 'branded',
    appliedAt: '2026-12-30T00:00:00.000Z',
    appliedSource: 'abc',
    pending: { action: 'apply', source: 'next', helperPid: 42, startedAt: 'now' },
    lastError: 'DESKTOP_ICON_APPLY_FAILED',
  })
  assert.equal(normalized.installed, 'branded')
  assert.equal(normalized.pending.action, 'apply')
  assert.equal(normalized.pending.helperPid, 42)
  const invalid = normalizeDesktopIconState({
    installed: 'branded',
    pending: { action: 'drop', helperPid: -1 },
    lastError: 'not a code',
  })
  assert.equal(invalid.pending, null)
  assert.equal(invalid.lastError, null)
  assert.equal(invalid.installed, 'branded')
})

test('mode and action availability follow pending, installed and error state', () => {
  const base = defaultDesktopIconState()
  assert.equal(desktopIconMode(base), 'default')
  assert.equal(canStartDesktopIconAction(base, 'apply'), true)
  assert.equal(canStartDesktopIconAction(base, 'restore'), false)

  const pendingApply = normalizeDesktopIconState({ pending: { action: 'apply', source: 'a' } })
  assert.equal(desktopIconMode(pendingApply), 'pendingApply')
  assert.equal(canStartDesktopIconAction(pendingApply, 'apply'), false)
  assert.equal(canStartDesktopIconAction(pendingApply, 'restore'), false)

  const pendingRestore = normalizeDesktopIconState({ installed: 'branded', pending: { action: 'restore' } })
  assert.equal(desktopIconMode(pendingRestore), 'pendingRestore')

  const applied = normalizeDesktopIconState({ installed: 'branded', appliedSource: 'a' })
  assert.equal(desktopIconMode(applied), 'applied')
  assert.equal(canStartDesktopIconAction(applied, 'restore'), true)

  const failed = normalizeDesktopIconState({ lastError: 'DESKTOP_ICON_APPLY_FAILED' })
  assert.equal(desktopIconMode(failed), 'failed')
  assert.equal(canStartDesktopIconAction(failed, 'apply'), true)
})

test('only the official DSH Desktop bundle identifier is accepted', () => {
  assert.equal(isSupportedBundleId(' com.deepseek.dsh\n'), true)
  assert.equal(isSupportedBundleId('com.example.dsh'), false)
  assert.equal(isSupportedBundleId(''), false)
})
