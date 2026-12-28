import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))

export function getPackageMeta() {
  return { name: manifest.name, version: manifest.version }
}
