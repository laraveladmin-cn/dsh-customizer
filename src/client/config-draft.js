/** Derive editable configuration-page drafts from a Host state snapshot. */

import { normalizeManualConfig } from '../shared/config-model.js'

/**
 * Manual fields edited while server mode is active are a new draft, not a
 * second saved source. Seed that draft from the effective server config so the
 * form reflects what is currently applied until the administrator saves it.
 */
function manualDraftFromSnapshot(snapshot) {
  const config = snapshot?.config || {}
  const effective = snapshot?.effective
  if (config.serviceUrl && effective?.configured && effective?.config) {
    return normalizeManualConfig(effective.config)
  }
  return normalizeManualConfig(config.manual)
}

export function draftsFromSnapshot(snapshot) {
  const config = snapshot?.config || {}
  return {
    server: {
      serviceUrl: config.serviceUrl || '',
      trustedOrigins: (config.trustedOrigins || []).join('\n'),
    },
    manual: manualDraftFromSnapshot(snapshot),
  }
}

export function initialMode(snapshot) {
  const config = snapshot?.config
  if (config?.serviceUrl) return 'server'
  return config?.manual?.branding?.name?.default ? 'manual' : 'server'
}
