import test from 'node:test'
import assert from 'node:assert/strict'

import { createDocumentMetaRuntime } from '../../src/client/document-meta.js'

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase()
    this.attributes = new Map()
    this.parent = null
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value))
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null
  }

  remove() {
    if (!this.parent) return
    const index = this.parent.children.indexOf(this)
    if (index >= 0) this.parent.children.splice(index, 1)
    this.parent = null
  }
}

class FakeHead {
  constructor() {
    this.children = []
  }

  appendChild(element) {
    element.parent = this
    this.children.push(element)
    return element
  }

  contains(element) {
    return this.children.includes(element)
  }
}

function fakeDocument() {
  const head = new FakeHead()
  return {
    title: 'DeepSeek Harness',
    head,
    createElement: (tag) => new FakeElement(tag),
  }
}

function snapshot(value) {
  return {
    configured: true,
    name: 'custom system',
    pageTitle: 'custom system 工作台',
    favicon: { light: 'https://cdn.example.com/favicon-light.svg', dark: 'https://cdn.example.com/favicon-dark.svg' },
    ...value,
  }
}

function liveRuntime(initial) {
  let current = snapshot(initial)
  const listeners = new Set()
  return {
    getSnapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      current = snapshot(next)
      for (const listener of [...listeners]) listener()
    },
  }
}

async function until(predicate) {
  for (let i = 0; i < 60; i += 1) {
    if (predicate()) return
    await new Promise((resolve) => setImmediate(resolve))
  }
  assert.fail('condition not reached')
}

test('document metadata follows branding, theme, localization and restores on removal', async () => {
  const documentTarget = fakeDocument()
  const runtime = liveRuntime({})
  let theme = 'light'
  const themeListeners = new Set()
  const meta = createDocumentMetaRuntime({
    runtime,
    documentTarget,
    getTheme: () => ({ active: { colorScheme: theme } }),
    subscribeTheme: (listener) => {
      themeListeners.add(listener)
      return () => themeListeners.delete(listener)
    },
  })

  assert.equal(documentTarget.title, 'custom system 工作台')
  assert.equal(documentTarget.head.children.length, 1)
  const link = documentTarget.head.children[0]
  assert.equal(link.getAttribute('rel'), 'icon')
  assert.equal(link.getAttribute('href'), 'https://cdn.example.com/favicon-light.svg')

  theme = 'dark'
  for (const listener of themeListeners) listener()
  await until(() => link.getAttribute('href') === 'https://cdn.example.com/favicon-dark.svg')
  assert.equal(documentTarget.head.children.length, 1)

  runtime.set({
    pageTitle: 'custom system Workspace',
    name: 'custom system',
    favicon: { light: 'https://cdn.example.com/favicon-light.svg', dark: '' },
  })
  assert.equal(documentTarget.title, 'custom system Workspace')
  await until(() => link.getAttribute('href') === 'https://cdn.example.com/favicon-light.svg')

  runtime.set({ configured: false })
  assert.equal(documentTarget.title, 'DeepSeek Harness')
  assert.equal(documentTarget.head.children.length, 0)

  meta.dispose()
})

test('document metadata leaves existing DSH icons intact and revokes managed asset URLs', async () => {
  const documentTarget = fakeDocument()
  const official = new FakeElement('link')
  official.setAttribute('rel', 'icon')
  official.setAttribute('href', './favicon.svg')
  documentTarget.head.appendChild(official)
  const assetId = 'a'.repeat(64)
  let objectUrl = ''
  let revoked = ''
  const runtime = liveRuntime({
    pageTitle: 'Asset brand',
    favicon: { light: `asset:${assetId}`, dark: '' },
  })
  const meta = createDocumentMetaRuntime({
    runtime,
    documentTarget,
    getTheme: () => ({ active: { colorScheme: 'light' } }),
    fetchImpl: async () => ({ ok: true, blob: async () => ({ id: assetId }) }),
    createObjectURL: () => {
      objectUrl = `blob:test-${assetId}`
      return objectUrl
    },
    revokeObjectURL: (url) => { revoked = url },
  })

  await until(() => documentTarget.head.children.length === 2
    && documentTarget.head.children.some((child) => child !== official && child.getAttribute('href')))
  const pluginLink = documentTarget.head.children.find((child) => child !== official)
  assert.equal(pluginLink.getAttribute('href'), objectUrl)
  assert.equal(official.getAttribute('href'), './favicon.svg')

  runtime.set({ configured: false })
  await until(() => documentTarget.head.children.length === 1)
  assert.equal(revoked, objectUrl)
  assert.equal(documentTarget.head.children[0], official)

  meta.dispose()
  assert.equal(documentTarget.title, 'DeepSeek Harness')
})
