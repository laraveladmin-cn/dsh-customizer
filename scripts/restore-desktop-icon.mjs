#!/usr/bin/env node
/**
 * Offline recovery for the desktop icon compatibility mode.
 * Run this with Node.js when the DSH settings page cannot be opened.
 * Never modifies the DSH profile; reads only the plugin's own backup folder.
 */
import { resolveDataDir } from '../src/host/paths.js'
import { restoreDesktopIconFromBackup } from '../src/host/desktop-icon/recovery.js'

function parseArgs(argv) {
  const result = { dataDir: '', appPath: '', help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index]
    if (item === '--help' || item === '-h') {
      result.help = true
      continue
    }
    if (item === '--data-dir' || item === '--app') {
      const value = argv[index + 1]
      if (!value) throw new Error('MISSING_ARGUMENT')
      if (item === '--data-dir') result.dataDir = value
      else result.appPath = value
      index += 1
    } else {
      throw new Error('UNKNOWN_ARGUMENT')
    }
  }
  return result
}

async function main() {
  let args
  try {
    args = parseArgs(process.argv.slice(2))
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 2
    return
  }
  if (args.help) {
    process.stdout.write('Usage: node scripts/restore-desktop-icon.mjs [--data-dir <dir>] [--app <app-bundle-or-executable-or-appimage>]\n')
    return
  }
  const dataDir = args.dataDir || resolveDataDir()
  const result = await restoreDesktopIconFromBackup({
    dataDir,
    appPath: args.appPath,
  })
  if (result.ok) {
    process.stdout.write('DESKTOP_ICON_RESTORED\n')
  } else {
    process.stderr.write(`${result.code || 'DESKTOP_ICON_RESTORE_FAILED'}\n`)
    process.exitCode = 1
  }
}

await main()
