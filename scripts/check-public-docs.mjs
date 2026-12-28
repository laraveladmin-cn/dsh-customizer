import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { DOCS_PLACEHOLDERS, resolvePublicDocs } from '../src/shared/public-docs.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const resolved = resolvePublicDocs({ name: pkg.name, version: pkg.version, env: process.env })
if (!resolved.ok) throw new Error(`cannot check public docs: ${resolved.code}`)

let failed = false
for (const [kind, url] of Object.entries(resolved.urls)) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) })
    const text = await response.text()
    const placeholder = Object.values(DOCS_PLACEHOLDERS).some((token) => text.includes(token))
    const ok = response.ok && text.trim() !== '' && !placeholder
    console.log(`${ok ? 'ok' : 'FAIL'} ${kind} ${response.status} ${url}`)
    if (kind === 'guide' && ok) {
      const missing = [resolved.urls.contract, resolved.urls.openapi].filter((link) => !text.includes(link))
      if (missing.length > 0) {
        failed = true
        console.error(`guide does not link to: ${missing.join(', ')}`)
      }
    }
    if (!ok) failed = true
  } catch (error) {
    failed = true
    console.error(`FAIL ${kind} ${url} (${error?.name || 'error'})`)
  }
}
if (failed) {
  console.error('Public docs are not available yet. Publish this exact package version first (see docs/RELEASE.md).')
  process.exit(1)
}
