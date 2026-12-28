import { resolvePublicDocs } from '../shared/public-docs.js'
import { getPackageMeta } from './package-meta.js'

/** Host-facing docs descriptor. Invalid or placeholder URLs are reported as unavailable. */
export function getPublicDocs(env = process.env, meta = getPackageMeta()) {
  const resolved = resolvePublicDocs({ name: meta.name, version: meta.version, env })
  return {
    url: resolved.ok ? resolved.urls.guide : null,
    version: meta.version,
    error: resolved.ok ? null : resolved.code,
  }
}
