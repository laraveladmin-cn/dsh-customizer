#!/usr/bin/env node
/**
 * Build the format-1 DSH plugin market index from package metadata and the
 * nineteen locale/*.json display descriptors.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { SUPPORTED_LOCALES } from '../src/shared/constants.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const output = path.join(root, 'market', 'index.json')
const args = process.argv.slice(2)
const check = args.includes('--check')
const timestampAt = args.indexOf('--timestamp')

function localizedMeta() {
  const titles = {}
  const descriptions = {}
  for (const locale of SUPPORTED_LOCALES) {
    const file = path.join(root, 'locale', `${locale}.json`)
    if (!existsSync(file)) throw new Error(`missing locale metadata: locale/${locale}.json`)
    const meta = JSON.parse(readFileSync(file, 'utf8')).meta
    if (!meta?.title || !meta?.description || !meta?.detail) {
      throw new Error(`incomplete locale metadata: locale/${locale}.json`)
    }
    const language = locale.toLowerCase()
    titles[language] = meta.title
    descriptions[language] = meta.description
  }
  return { titles, descriptions }
}

function existingTimestamp() {
  if (!existsSync(output)) return undefined
  try {
    return JSON.parse(readFileSync(output, 'utf8'))?.plugins?.[0]?.versions?.[0]?.publishTimestamp
  } catch {
    return undefined
  }
}

function publishTimestamp() {
  if (timestampAt !== -1 && args[timestampAt + 1]) {
    const value = Number(args[timestampAt + 1])
    if (!Number.isFinite(value) || value <= 0) throw new Error('--timestamp expects unix seconds')
    return Math.floor(value)
  }
  return existingTimestamp() ?? Math.floor(Date.now() / 1000)
}

function buildIndex() {
  const { titles, descriptions } = localizedMeta()
  return {
    format: 1,
    title: titles,
    description: descriptions,
    metadata: {
      categories: {
        ui: { title: { en: 'Interface', zh: '界面' } },
      },
      labels: {},
      sortKeys: {},
    },
    plugins: [
      {
        name: pkg.name,
        title: titles,
        description: descriptions,
        icon: `https://fastly.jsdelivr.net/npm/${pkg.name}/icon.svg`,
        author: typeof pkg.author === 'string' ? pkg.author : pkg.author?.name,
        homepage: pkg.homepage,
        repository: {
          url: String(pkg.repository?.url || '').replace(/^git\+/, '').replace(/\.git$/, '.git'),
        },
        metadata: {
          category: 'ui',
          keywords: pkg.keywords ?? [],
          labels: [],
          sortKeys: {},
        },
        versions: [
          {
            version: pkg.version,
            publishTimestamp: publishTimestamp(),
            source: { type: 'npm' },
            engines: pkg.engines ?? {},
          },
        ],
      },
    ],
  }
}

const next = `${JSON.stringify(buildIndex(), null, 2)}\n`
if (check) {
  const current = existsSync(output) ? readFileSync(output, 'utf8') : ''
  if (current !== next) {
    console.error('build-index: market/index.json is stale — run \`pnpm run index\`')
    process.exit(1)
  }
  console.log('build-index: market/index.json is up to date')
} else {
  mkdirSync(path.join(root, 'market'), { recursive: true })
  writeFileSync(output, next)
  console.log(`build-index: wrote market/index.json (${pkg.name}@${pkg.version})`)
}
