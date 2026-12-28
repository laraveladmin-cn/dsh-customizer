import test from 'node:test'
import assert from 'node:assert/strict'

import {
  BRAND_SLOT_PRIORITY,
  bindBrandOccupant,
  registerBrandSlots,
} from '../../src/client/branding/occupant.js'

function runtime(initial) {
  let snapshot = initial
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      snapshot = { ...snapshot, ...next }
      for (const listener of [...listeners]) listener()
    },
    listenerCount: () => listeners.size,
  }
}

const inactive = { ready: true, configured: false, name: '' }
const active = { ready: true, configured: true, name: '星桥 CRM', heroHeadline: '欢迎使用星桥 CRM' }

test('brand occupants register only while a ready, configured brand exists', () => {
  const store = runtime(inactive)
  let entries = 0
  let disposed = 0
  const cleanup = bindBrandOccupant(store, () => {
    entries += 1
    return () => { disposed += 1 }
  })
  assert.equal(entries, 0)

  store.set({ ...active })
  assert.equal(entries, 1)
  assert.equal(disposed, 0)
  store.set({ ready: true, configured: true, name: 'Another' })
  assert.equal(entries, 1)

  store.set({ ...inactive })
  assert.equal(disposed, 1)
  store.set({ ready: true, configured: true, name: '' })
  assert.equal(entries, 1)
  store.set({ ...active })
  assert.equal(entries, 2)

  cleanup()
  assert.equal(disposed, 2)
  assert.equal(store.listenerCount(), 0)
  store.set({ ...inactive })
  store.set({ ...active })
  assert.equal(entries, 2)
})

test('plugin registration targets the four public brand surfaces with the expected priorities', () => {
  const store = runtime(inactive)
  const components = {
    SidebarBrandMark: function SidebarBrandMark() {},
    SidebarBrandName: function SidebarBrandName() {},
    HeroBrandMark: function HeroBrandMark() {},
    HeroHeadline: function HeroHeadline() {},
  }
  const registrations = []
  const injected = []
  const entryDisposals = []
  const cleanups = []
  const ctx = {
    slots: {
      inject(name, callback) {
        injected.push(name)
        const cleanup = callback()
        cleanups.push(cleanup)
        return () => cleanup()
      },
      register(options, component) {
        registrations.push({ options, component })
        const dispose = () => { entryDisposals.push(options.name) }
        return dispose
      },
    },
  }
  const disposeAll = registerBrandSlots(ctx, store, components)
  assert.deepEqual(injected, [
    'sidebar.brand.mark',
    'sidebar.brand.name',
    'conversation.hero.brand.mark',
    'conversation.hero.headline',
  ])
  assert.equal(registrations.length, 0)

  store.set({ ...active })
  assert.equal(registrations.length, 4)
  const byName = Object.fromEntries(registrations.map((entry) => [entry.options.name, entry]))
  assert.equal(byName['sidebar.brand.mark'].options.priority, BRAND_SLOT_PRIORITY)
  assert.equal(byName['sidebar.brand.name'].options.priority, BRAND_SLOT_PRIORITY)
  assert.equal(byName['conversation.hero.brand.mark'].options.priority, 0)
  assert.equal(byName['conversation.hero.headline'].options.id, 'dsh-customizer-hero-headline')
  assert.equal(byName['conversation.hero.headline'].options.order, -100)
  assert.equal(byName['sidebar.brand.mark'].component, components.SidebarBrandMark)
  assert.equal(byName['sidebar.brand.name'].component, components.SidebarBrandName)
  assert.equal(byName['conversation.hero.brand.mark'].component, components.HeroBrandMark)
  assert.equal(byName['conversation.hero.headline'].component, components.HeroHeadline)

  store.set({ ...inactive })
  assert.deepEqual(entryDisposals.slice().sort(), [
    'conversation.hero.brand.mark',
    'conversation.hero.headline',
    'sidebar.brand.mark',
    'sidebar.brand.name',
  ])

  store.set({ ...active })
  assert.equal(registrations.length, 8)
  disposeAll()
  assert.equal(store.listenerCount(), 0)
})

test('hero headline occupant is registered only while a custom headline exists', () => {
  const store = runtime({ ready: true, configured: true, name: '星桥 CRM', heroHeadline: '' })
  let registrations = 0
  let disposals = 0
  const cleanup = bindBrandOccupant(
    store,
    () => {
      registrations += 1
      return () => { disposals += 1 }
    },
    (snapshot) => Boolean(snapshot.ready && snapshot.configured && snapshot.heroHeadline),
  )
  assert.equal(registrations, 0)
  store.set({ heroHeadline: '欢迎使用星桥 CRM' })
  assert.equal(registrations, 1)
  store.set({ heroHeadline: '' })
  assert.equal(disposals, 1)
  store.set({ heroHeadline: '欢迎回来' })
  assert.equal(registrations, 2)
  cleanup()
  assert.equal(disposals, 2)
})
