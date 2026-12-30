import { homedir } from 'node:os'
import path from 'node:path'

import { exists } from './fs-helpers.js'
import { restorePending } from './helper.js'
import { restoreLinuxPending } from './linux.js'
import {
  readBackupMeta,
  readDesktopIconState,
  writeDesktopIconState,
} from './state.js'
import { restoreWindowsPending } from './win.js'

async function defaultMacAppPath() {
  for (const candidate of [
    '/Applications/DeepSeek Harness.app',
    path.join(homedir(), 'Applications', 'DeepSeek Harness.app'),
  ]) {
    if (await exists(candidate)) return candidate
  }
  return ''
}

/**
 * Restore the original icon without relying on the plugin settings page.
 * Used by the offline recovery script when a compatibility-mode patch failed
 * to launch or DSH cannot be opened.
 */
export async function restoreDesktopIconFromBackup({
  dataDir,
  appPath = '',
  platform = process.platform,
  env = process.env,
  homeDir = homedir(),
  run,
} = {}) {
  const backup = await readBackupMeta(dataDir)
  if (!backup) return { ok: false, code: 'DESKTOP_ICON_NOT_APPLIED' }
  let target = String(appPath || '').trim()
  if (!target && platform === 'darwin') target = await defaultMacAppPath()
  if (!target && platform === 'linux') target = String(env?.APPIMAGE || '').trim()
  if (!target) return { ok: false, code: 'DESKTOP_ICON_APP_UNSUPPORTED' }
  const state = await readDesktopIconState(dataDir)
  await writeDesktopIconState(dataDir, {
    ...state,
    pending: {
      action: 'restore',
      source: null,
      startedAt: new Date().toISOString(),
      helperPid: null,
    },
  })
  let result
  if (platform === 'win32') {
    result = await restoreWindowsPending({ dataDir, appPath: target })
  } else if (platform === 'linux') {
    result = await restoreLinuxPending({ dataDir, appPath: target, env, homeDir })
  } else {
    result = await restorePending({ dataDir, appPath: target, ...(run ? { run } : {}) })
  }
  return result.ok ? { ok: true } : { ok: false, code: result.code || 'DESKTOP_ICON_RESTORE_FAILED' }
}
