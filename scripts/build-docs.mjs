import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expandDocsTemplate, resolvePublicDocs } from '../src/shared/public-docs.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const resolved = resolvePublicDocs({ name: pkg.name, version: pkg.version, env: process.env })
if (!resolved.ok) throw new Error(`cannot build public docs: ${resolved.code}`)
const template = await readFile(path.join(root, 'docs/SERVER_AGENT_GUIDE.md'), 'utf8')
const text = expandDocsTemplate(template, resolved.urls)
await mkdir(path.join(root, 'lib'), { recursive: true })
await writeFile(path.join(root, 'lib/SERVER_AGENT_GUIDE.md'), text)
console.log(`built lib/SERVER_AGENT_GUIDE.md (${resolved.urls.guide})`)
