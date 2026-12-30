import test from 'node:test'
import assert from 'node:assert/strict'

import { createAccountSettingsVisibility } from '../../src/client/account/settings-visibility.js'

class FakeStyle {
  constructor() {
    this.values = new Map()
    this.priorities = new Map()
  }

  setProperty(name, value, priority = '') {
    this.values.set(name, value)
    this.priorities.set(name, priority)
  }

  getPropertyValue(name) {
    return this.values.get(name) || ''
  }

  getPropertyPriority(name) {
    return this.priorities.get(name) || ''
  }

  removeProperty(name) {
    this.values.delete(name)
    this.priorities.delete(name)
  }
}

class FakeButton {
  constructor(label, active = false) {
    this.textContent = label
    this.hidden = false
    this.attributes = new Map(active ? [['aria-current', 'true']] : [])
    this.style = new FakeStyle()
    this.clicked = 0
    this.isConnected = true
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value))
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null
  }

  removeAttribute(name) {
    this.attributes.delete(name)
  }

  click() {
    this.clicked += 1
  }
}

class FakePanel {
  constructor(buttons) {
    this.buttons = buttons
  }

  querySelectorAll(selector) {
    return selector === 'nav button' ? this.buttons : []
  }
}

class FakeDocument {
  constructor(panel) {
    this.panel = panel
    this.body = {}
  }

  querySelector(selector) {
    return selector === '[data-shortcut-modal="settings"]' ? this.panel : null
  }
}

class FakeObserver {
  static instances = []

  constructor(callback) {
    this.callback = callback
    this.disconnected = false
    this.options = null
    FakeObserver.instances.push(this)
  }

  observe(target, options) {
    this.target = target
    this.options = options
  }

  disconnect() {
    this.disconnected = true
  }

  trigger() {
    if (!this.disconnected) this.callback()
  }
}

function entries() {
  return [
    { options: { id: 'account', order: -10, label: () => '账号与余额' } },
    { options: { id: 'general', order: 0, label: '通用设置' } },
    { options: { id: 'dsh-customizer-account', order: 50, label: () => '账号' } },
  ]
}

function runtime(accountEntry = 'custom') {
  let snapshot = { configured: true, ui: { accountEntry } }
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      snapshot = { ...snapshot, ...next }
      for (const listener of [...listeners]) listener()
    },
  }
}

test('custom mode hides the official account nav and shows the plugin account nav only when signed in', () => {
  FakeObserver.instances = []
  const buttons = [new FakeButton('账号与余额', true), new FakeButton('通用设置'), new FakeButton('账号')]
  const documentTarget = new FakeDocument(new FakePanel(buttons))
  const config = runtime('custom')
  const opened = []
  let signedIn = true
  const visibility = createAccountSettingsVisibility({
    runtime: config,
    slots: { entries },
    documentTarget,
    getNavigation: () => ({ open: (target) => opened.push(target) }),
    getAccountSignedIn: () => signedIn,
    MutationObserverImpl: FakeObserver,
  })

  assert.equal(buttons[0].hidden, true)
  assert.equal(buttons[0].getAttribute('aria-hidden'), 'true')
  assert.equal(buttons[0].style.getPropertyValue('display'), 'none')
  assert.equal(buttons[1].hidden, false)
  assert.equal(buttons[2].hidden, false)
  assert.deepEqual(opened, [{ section: 'dsh-customizer-account' }])
  assert.equal(FakeObserver.instances.length, 1)
  assert.equal(FakeObserver.instances[0].disconnected, false)

  signedIn = false
  visibility.refresh()
  assert.deepEqual(opened, [{ section: 'dsh-customizer-account' }, { section: 'general' }])
  assert.equal(buttons[2].hidden, true)
  assert.equal(buttons[2].getAttribute('aria-hidden'), 'true')
  assert.equal(buttons[2].style.getPropertyValue('display'), 'none')

  signedIn = true
  visibility.refresh()
  assert.equal(buttons[2].hidden, false)
  assert.equal(buttons[2].getAttribute('aria-hidden'), null)
  assert.equal(buttons[2].style.getPropertyValue('display'), '')

  config.set({ ui: { accountEntry: 'dsh' } })
  assert.equal(buttons[0].hidden, false)
  assert.equal(buttons[0].getAttribute('aria-hidden'), null)
  assert.equal(buttons[0].style.getPropertyValue('display'), '')
  assert.equal(FakeObserver.instances[0].disconnected, true)

  config.set({ ui: { accountEntry: 'custom' } })
  assert.equal(buttons[0].hidden, true)
  assert.equal(FakeObserver.instances.length, 2)

  visibility.dispose()
  assert.equal(buttons[0].hidden, false)
  assert.equal(buttons[2].hidden, false)
  assert.equal(buttons[0].style.getPropertyValue('display'), '')
  assert.equal(buttons[0].__dshCustomizerRedirected, undefined)
  assert.equal(FakeObserver.instances[1].disconnected, true)
})

test('custom mode signed out redirects an active official account page to general settings', () => {
  FakeObserver.instances = []
  const buttons = [new FakeButton('账号与余额', true), new FakeButton('通用设置'), new FakeButton('账号')]
  const documentTarget = new FakeDocument(new FakePanel(buttons))
  const visibility = createAccountSettingsVisibility({
    runtime: runtime('custom'),
    slots: { entries },
    documentTarget,
    getNavigation: () => undefined,
    getAccountSignedIn: () => false,
    MutationObserverImpl: FakeObserver,
  })
  assert.equal(buttons[0].hidden, true)
  assert.equal(buttons[1].clicked, 1)
  assert.equal(buttons[2].hidden, true)
  assert.equal(buttons[2].clicked, 0)
  visibility.dispose()
})

test('DSH native mode leaves all account navigation untouched', () => {
  FakeObserver.instances = []
  const buttons = [new FakeButton('账号与余额'), new FakeButton('通用设置'), new FakeButton('账号')]
  const documentTarget = new FakeDocument(new FakePanel(buttons))
  const visibility = createAccountSettingsVisibility({
    runtime: runtime('dsh'),
    slots: { entries },
    documentTarget,
    getNavigation: () => undefined,
    getAccountSignedIn: () => false,
    MutationObserverImpl: FakeObserver,
  })
  assert.equal(buttons.some((button) => button.hidden), false)
  assert.equal(FakeObserver.instances.length, 0)
  visibility.dispose()
})

test('missing official account section or a closed settings panel restores tracked state', () => {
  FakeObserver.instances = []
  const buttons = [new FakeButton('通用设置'), new FakeButton('账号')]
  const documentTarget = new FakeDocument(new FakePanel(buttons))
  let current = entries().slice(1)
  const visibility = createAccountSettingsVisibility({
    runtime: runtime('custom'),
    slots: { entries: () => current },
    documentTarget,
    getNavigation: () => undefined,
    getAccountSignedIn: () => false,
    MutationObserverImpl: FakeObserver,
  })
  assert.equal(buttons[0].hidden, false)
  assert.equal(buttons[1].hidden, true)

  current = entries()
  const nextButtons = [new FakeButton('账号与余额'), new FakeButton('通用设置'), new FakeButton('账号', true)]
  documentTarget.panel = new FakePanel(nextButtons)
  FakeObserver.instances[0].trigger()
  assert.equal(nextButtons[0].hidden, true)
  assert.equal(nextButtons[2].hidden, true)

  documentTarget.panel = null
  FakeObserver.instances[0].trigger()
  assert.equal(documentTarget.panel, null)
  assert.equal(nextButtons[0].hidden, false)
  assert.equal(nextButtons[2].hidden, false)
  visibility.dispose()
})
