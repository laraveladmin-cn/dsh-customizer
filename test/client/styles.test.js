import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

async function jsFiles(dir) {
  const files = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await jsFiles(full))
    else if (/\.(?:js|jsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

test('configuration styles use DSH theme tokens and no hard-coded colors', async () => {
  for (const name of ['config.css', 'controls.css']) {
    const css = await readFile(path.join(root, 'src/client/styles', name), 'utf8')
    assert.ok(css.includes('var(--dsw-alias-'), name)
    assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css), `${name} contains a hard-coded hex color`)
    assert.ok(!/\brgba?\(|\bhsla?\(/i.test(css), `${name} contains a hard-coded rgb/hsl color`)
  }
  const controls = await readFile(path.join(root, 'src/client/styles/controls.css'), 'utf8')
  assert.match(controls, /dc-tab-radio::after/)
  assert.match(controls, /transition:\s*transform/)
  assert.match(controls, /@keyframes dc-panel-in/)
  assert.match(controls, /prefers-reduced-motion:\s*reduce/)
  assert.match(controls, /dc-support-overlay/)
  assert.match(controls, /dc-support-zoom/)
  const config = await readFile(path.join(root, 'src/client/styles/config.css'), 'utf8')
  assert.ok(!/padding-left\s*:/.test(config), 'config.css contains a physical left padding')
  assert.ok(!/text-align:\s*right/.test(config), 'config.css contains a physical right alignment')
  const configPage = await readFile(path.join(root, 'src/client/pages/ConfigPage.jsx'), 'utf8')
  assert.match(configPage, /dir=\{direction\}/)
})

test('Client modules do not import other DSH client packages', async () => {
  for (const file of await jsFiles(path.join(root, 'src/client'))) {
    const source = await readFile(file, 'utf8')
    assert.ok(!/from ['"]@deepseek-ai\//.test(source), `${path.relative(root, file)} imports a DSH client package`)
    assert.ok(!/require\(['"]@deepseek-ai\//.test(source), `${path.relative(root, file)} requires a DSH client package`)
  }
})

test('server guide template carries public URL placeholders instead of local contract paths', async () => {
  const guide = await readFile(path.join(root, 'docs/SERVER_AGENT_GUIDE.md'), 'utf8')
  assert.ok(guide.includes('{{GUIDE_URL}}'))
  assert.ok(guide.includes('{{CONTRACT_URL}}'))
  assert.ok(guide.includes('{{OPENAPI_URL}}'))
  assert.ok(!guide.includes('docs/server-api-contract.md'))
  assert.ok(!guide.includes('docs/server-api-openapi.yaml'))
})
