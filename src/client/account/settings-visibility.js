/**
 * Delayed UI-only compatibility shim for the Settings account entries.
 *
 * DSH 0.4.0-rc.1 exposes settings.section only as an additive list and projects
 * the raw ledger into the Settings navigation. While ui.accountEntry is
 * "custom", this shim hides the official account navigation cell and hides the
 * plugin's own account cell while the custom account is signed out. An active
 * official account page is redirected to the plugin account section. It never
 * removes registrations, changes DSH account logic, or touches credentials or
 * balances. Every mutation is restored on config change and plugin disposal.
 */

import { isCustomAccountEntry } from '../../shared/branding.js'

const OFFICIAL_SECTION_ID = 'account'
const CUSTOMER_SECTION_ID = 'dsh-customizer-account'
const GENERAL_SECTION_ID = 'general'

function entriesOf(slots) {
  try {
    const entries = slots?.entries?.('settings.section') || []
    return [...entries].filter(Boolean).sort((left, right) => (
      (left.options?.order ?? 0) - (right.options?.order ?? 0)
    ))
  } catch {
    return []
  }
}

function labelOf(entry) {
  const value = entry?.options?.label
  try {
    return typeof value === 'function' ? String(value() || '').trim() : String(value || '').trim()
  } catch {
    return ''
  }
}

function remember(button) {
  return {
    hidden: Boolean(button.hidden),
    hiddenAttribute: button.getAttribute('hidden'),
    ariaHidden: button.getAttribute('aria-hidden'),
    display: button.style?.getPropertyValue?.('display') || '',
    displayPriority: button.style?.getPropertyPriority?.('display') || '',
  }
}

function restore(button, original) {
  try {
    if (original.hiddenAttribute === null || original.hiddenAttribute === undefined) button.removeAttribute('hidden')
    else button.setAttribute('hidden', original.hiddenAttribute)
    if (original.ariaHidden === null || original.ariaHidden === undefined) button.removeAttribute('aria-hidden')
    else button.setAttribute('aria-hidden', original.ariaHidden)
    button.hidden = original.hidden
    if (button.style?.removeProperty) {
      button.style.removeProperty('display')
      if (original.display) button.style.setProperty('display', original.display, original.displayPriority)
    }
  } catch {
    /* stale detached element */
  }
}

function hide(button) {
  if (button.hidden === true && button.getAttribute('hidden') !== null) {
    if (button.getAttribute('aria-hidden') === 'true') {
      if (button.style?.getPropertyValue?.('display') === 'none') return
    }
  }
  button.hidden = true
  button.setAttribute('hidden', '')
  button.setAttribute('aria-hidden', 'true')
  try { button.style?.setProperty?.('display', 'none', 'important') } catch { /* read-only style */ }
}

/**
 * @param {object} options
 * @param {{getSnapshot:() => object, subscribe:(fn:() => void) => () => void}} options.runtime
 * @param {{entries: (name: string) => readonly object[]}} options.slots
 * @param {{querySelector: Function}} options.documentTarget
 * @param {() => ({open: Function}|undefined)} [options.getNavigation]
 * @param {() => boolean} [options.getAccountSignedIn]
 */
export function createAccountSettingsVisibility({
  runtime,
  slots,
  documentTarget = typeof document !== 'undefined' ? document : undefined,
  getNavigation,
  getAccountSignedIn = () => false,
  MutationObserverImpl = typeof MutationObserver !== 'undefined' ? MutationObserver : undefined,
  reportError = () => {},
} = {}) {
  if (!runtime || !slots || !documentTarget || typeof documentTarget.querySelector !== 'function') {
    return { refresh() {}, dispose() {} }
  }

  const hidden = new Map()
  const redirected = new Set()
  let observer = null
  let observing = false
  let disposed = false

  function customMode() {
    const snapshot = runtime.getSnapshot()
    return Boolean(snapshot?.configured && isCustomAccountEntry(snapshot?.ui))
  }

  function accountSignedIn() {
    try {
      return Boolean(getAccountSignedIn?.())
    } catch {
      return false
    }
  }

  function restoreAll() {
    for (const [button, original] of hidden) restore(button, original)
    hidden.clear()
    for (const button of redirected) {
      try { delete button.__dshCustomizerRedirected } catch { /* stale element */ }
    }
    redirected.clear()
  }

  function stopObserver() {
    if (!observing) return
    observing = false
    try { observer?.disconnect?.() } catch { /* ignore */ }
    observer = null
  }

  function startObserver() {
    if (observing || disposed || typeof MutationObserverImpl !== 'function') return
    const target = documentTarget.body || documentTarget.documentElement
    if (!target) return
    try {
      observer = new MutationObserverImpl(() => { scan() })
      observer.observe(target, { childList: true, subtree: true, attributes: true })
      observing = true
    } catch {
      observer = null
      reportError()
    }
  }

  function syncObserver() {
    if (customMode()) startObserver()
    else {
      stopObserver()
      restoreAll()
    }
  }

  function buttonFor(entries, buttons, id) {
    const index = entries.findIndex((entry) => entry.options?.id === id)
    if (index < 0) return undefined
    const label = labelOf(entries[index])
    let target = buttons[index]
    if (label && (!target || String(target.textContent || '').trim() !== label)) {
      const matches = buttons.filter((button) => String(button.textContent || '').trim() === label)
      target = matches.length === 1 ? matches[0] : undefined
    }
    return target
  }

  function redirectOfficial(target, entries, buttons) {
    const active = target.getAttribute?.('aria-current') === 'true'
    if (!active) {
      if (target.__dshCustomizerRedirected) {
        delete target.__dshCustomizerRedirected
        redirected.delete(target)
      }
      return
    }
    const targetId = accountSignedIn() ? CUSTOMER_SECTION_ID : GENERAL_SECTION_ID
    if (target.__dshCustomizerRedirected === targetId) return
    target.__dshCustomizerRedirected = targetId
    redirected.add(target)
    const hasTargetSection = entries.some((entry) => entry.options?.id === targetId)
    let navigated = false
    try {
      const navigation = typeof getNavigation === 'function' ? getNavigation() : undefined
      if (hasTargetSection && navigation && typeof navigation.open === 'function') {
        navigation.open({ section: targetId })
        navigated = true
      }
    } catch {
      navigated = false
    }
    if (!navigated) {
      const preferred = buttonFor(entries, buttons, targetId)
      const firstOther = entries
        .map((entry) => ({ id: entry.options?.id, button: buttonFor(entries, buttons, entry.options?.id) }))
        .find(({ id, button }) => (
          button && button !== target && id !== OFFICIAL_SECTION_ID
          && (accountSignedIn() || id !== CUSTOMER_SECTION_ID)
        ))?.button
      const fallback = preferred && preferred !== target ? preferred : firstOther
      try { fallback?.click?.() } catch { reportError() }
    }
  }

  function scan() {
    if (disposed) return
    if (!customMode()) {
      stopObserver()
      restoreAll()
      return
    }
    startObserver()
    const entries = entriesOf(slots)
    const panel = documentTarget.querySelector('[data-shortcut-modal="settings"]')
    if (!panel) {
      restoreAll()
      return
    }
    const buttons = panel.querySelectorAll ? [...panel.querySelectorAll('nav button')] : []
    if (buttons.length === 0) return

    const hideTargets = new Set()
    const official = buttonFor(entries, buttons, OFFICIAL_SECTION_ID)
    if (official) {
      redirectOfficial(official, entries, buttons)
      hideTargets.add(official)
    }
    const customer = buttonFor(entries, buttons, CUSTOMER_SECTION_ID)
    if (customer) {
      if (!accountSignedIn()) hideTargets.add(customer)
      else if (customer.__dshCustomizerRedirected) {
        delete customer.__dshCustomizerRedirected
        redirected.delete(customer)
      }
    }

    for (const [button, original] of [...hidden]) {
      if (button.isConnected === false) {
        hidden.delete(button)
        continue
      }
      if (!hideTargets.has(button)) {
        restore(button, original)
        hidden.delete(button)
      }
    }
    for (const button of hideTargets) {
      if (!hidden.has(button)) hidden.set(button, remember(button))
      hide(button)
    }
  }

  function refresh() {
    if (disposed) return
    if (!customMode()) {
      stopObserver()
      restoreAll()
      return
    }
    syncObserver()
    scan()
  }

  let unsubscribe = () => {}
  try {
    unsubscribe = runtime.subscribe(refresh) || (() => {})
  } catch {
    unsubscribe = () => {}
  }
  refresh()

  return {
    refresh,
    dispose() {
      if (disposed) return
      disposed = true
      try { unsubscribe() } catch { /* ignore */ }
      stopObserver()
      restoreAll()
    },
  }
}
