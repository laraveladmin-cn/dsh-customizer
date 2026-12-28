import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const roots = ['src', 'scripts', 'test']
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.css'])
const limit = 800

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await walk(full))
    else if (entry.isFile() && extensions.has(path.extname(entry.name))) files.push(full)
  }
  return files
}

const files = []
for (const dir of roots) {
  const full = path.join(root, dir)
  try {
    if ((await stat(full)).isDirectory()) files.push(...await walk(full))
  } catch {
    // A directory may arrive in a later milestone.
  }
}

const counts = []
for (const file of files.sort()) {
  const text = await readFile(file, 'utf8')
  counts.push({ file: path.relative(root, file), lines: text.split('\n').length - (text.endsWith('\n') ? 1 : 0) })
}

const violations = counts.filter((item) => item.lines > limit)
const longest = [...counts].sort((a, b) => b.lines - a.lines).slice(0, 10)
console.log(`checked ${counts.length} hand-written files; limit ${limit} lines`)
for (const item of longest) console.log(`  ${String(item.lines).padStart(4)}  ${item.file}`)
if (violations.length > 0) {
  console.error(`\nFiles over ${limit} lines:`)
  for (const item of violations) console.error(`  ${item.lines}  ${item.file}`)
  process.exit(1)
}
