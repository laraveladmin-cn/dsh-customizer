import { homedir } from 'node:os'
import path from 'node:path'

import {
  ASSETS_DIR_NAME,
  BOOTSTRAP_CACHE_FILE,
  DATA_DIR_NAME,
} from '../shared/constants.js'

/** Resolve the plugin data directory. Tests can override via DSH_CUSTOMIZER_DATA_DIR. */
export function resolveDataDir(env = process.env) {
  const override = String(env.DSH_CUSTOMIZER_DATA_DIR || '').trim()
  if (override) return path.resolve(override)
  const home = String(env.DSH_HOME || '').trim() || path.join(homedir(), '.dsh')
  return path.join(home, 'plugin-data', DATA_DIR_NAME)
}

export function resolveAssetsDir(dataDir) {
  return path.join(dataDir, ASSETS_DIR_NAME)
}

export function resolveBootstrapCacheFile(dataDir) {
  return path.join(dataDir, BOOTSTRAP_CACHE_FILE)
}
