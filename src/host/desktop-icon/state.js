import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'

import {
  DESKTOP_ICON_DIR_NAME,
  defaultDesktopIconState,
  normalizeDesktopIconState,
} from '../../shared/desktop-icon.js'

export function resolveDesktopIconPaths(dataDir) {
  const dir = path.join(dataDir, DESKTOP_ICON_DIR_NAME)
  const backupDir = path.join(dir, 'backup')
  return {
    dir,
    stateFile: path.join(dir, 'state.json'),
    stageDir: path.join(dir, 'stage'),
    stageIcns: path.join(dir, 'stage', 'icon.icns'),
    stagePng: path.join(dir, 'stage', 'icon.png'),
    stageIco: path.join(dir, 'stage', 'icon.ico'),
    backupDir,
    backupComplete: path.join(backupDir, 'complete'),
    backupMeta: path.join(backupDir, 'meta.json'),
    backupIcns: path.join(backupDir, 'icon.icns'),
    backupPng: path.join(backupDir, 'icon.png'),
    backupTray: path.join(backupDir, 'tray.ico'),
    backupEntry: path.join(backupDir, 'desktop-entry'),
    backupSignature: path.join(backupDir, 'signature'),
    backupExecutable: path.join(backupDir, 'main-executable'),
  }
}

export async function readDesktopIconState(dataDir) {
  try {
    const raw = JSON.parse(await readFile(resolveDesktopIconPaths(dataDir).stateFile, 'utf8'))
    return normalizeDesktopIconState(raw)
  } catch {
    return defaultDesktopIconState()
  }
}

export async function writeDesktopIconState(dataDir, state) {
  const paths = resolveDesktopIconPaths(dataDir)
  const normalized = normalizeDesktopIconState(state)
  await mkdir(paths.dir, { recursive: true, mode: 0o700 })
  const tempFile = path.join(paths.dir, `.state-${randomUUID()}.tmp`)
  await writeFile(tempFile, JSON.stringify(normalized, null, 2), { mode: 0o600 })
  await rename(tempFile, paths.stateFile)
  return normalized
}

export async function readBackupMeta(dataDir) {
  try {
    const raw = JSON.parse(await readFile(resolveDesktopIconPaths(dataDir).backupMeta, 'utf8'))
    if (!raw || typeof raw !== 'object') return null
    return {
      platform: typeof raw.platform === 'string' ? raw.platform : '',
      version: typeof raw.version === 'string' ? raw.version : '',
      executable: typeof raw.executable === 'string' ? raw.executable : '',
      hasIconPng: raw.hasIconPng === true,
      hasTray: raw.hasTray === true,
      hadEntry: raw.hadEntry === true,
      hadPixmap: raw.hadPixmap === true,
    }
  } catch {
    return null
  }
}
