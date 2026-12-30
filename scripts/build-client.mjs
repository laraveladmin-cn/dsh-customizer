import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const entry = path.join(root, 'src/client/index.jsx')
const outfile = path.join(root, 'lib/client.js')

const result = await build({
  absWorkingDir: root,
  entryPoints: [entry],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  legalComments: 'none',
  external: ['react', 'react/jsx-runtime', 'react-dom'],
  loader: { '.css': 'text' },
  logLevel: 'info',
})

const code = result.outputFiles[0].text
const bundle = `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{var module={exports:{}};var exports=module.exports;${code}\nreturn module.exports;}});\n`

if (!bundle.includes('window.__ModuleLoader__.load') || !bundle.includes(pkg.name)) {
  throw new Error('client bundle does not use the DSH ModuleLoader format')
}

await mkdir(path.dirname(outfile), { recursive: true })
await writeFile(outfile, bundle)
console.log(`built ${path.relative(root, outfile)} (${bundle.length} bytes)`)
