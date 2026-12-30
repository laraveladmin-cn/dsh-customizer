import React from 'react'

import { PACKAGE_NAME } from '../shared/constants.js'
import { isCustomAccountEntry } from '../shared/branding.js'
import { createBrandingStore } from './branding-store.js'
import { registerBrandingSlots } from './branding/registration.js'
import { ConfigPage } from './pages/ConfigPage.jsx'
import { AccountPage } from './account/AccountPage.jsx'
import { AccountIcon } from './account/AccountIcon.jsx'
import { AccountLauncher } from './account/AccountLauncher.jsx'
import { AccountOnboarding } from './account/AccountOnboarding.jsx'
import { createAccountPresenceStore } from './account/presence.js'
import { createAccountSettingsVisibility } from './account/settings-visibility.js'
import { createDocumentMetaRuntime } from './document-meta.js'
import css from './styles/config.css'
import controlsCss from './styles/controls.css'
import desktopIconCss from './styles/desktop-icon.css'
import { localeDefinitions, localeDicts } from './i18n/index.js'

const NS = 'dshCustomizer'

export const inject = ['slots', 'locale']

export function apply(ctx) {
  ctx.effect(() => {
    const disposers = []
    // DSH ships only a subset natively. Contribute the other interface languages
    // to DSH's language menu, exactly like other multilingual bundles, and leave
    // them untouched when another language pack already owns the id.
    for (const definition of localeDefinitions) {
      if (definition.builtin) continue
      try {
        disposers.push(ctx.locale.addLanguage({
          id: definition.id,
          label: definition.label,
          fallback: definition.fallback,
        }))
      } catch {
        // Already provided by DSH or another language-pack plugin.
      }
    }
    try {
      disposers.push(ctx.locale.register(NS, localeDicts))
    } catch {
      // Keep the existing namespace owner if a second copy is present.
    }
    return () => {
      for (const dispose of disposers.reverse()) {
        try { dispose?.() } catch { /* already disposed */ }
      }
    }
  }, 'dsh-customizer: locale')

  ctx.effect(() => {
    const readLocale = () => {
      if (typeof ctx.locale.getSnapshot === 'function') return ctx.locale.getSnapshot().active
      if (typeof ctx.locale.getLocale === 'function') return ctx.locale.getLocale().active
      return ''
    }
    const runtime = createBrandingStore({
      getLocale: readLocale,
      subscribeLocale: typeof ctx.locale.subscribe === 'function'
        ? (listener) => ctx.locale.subscribe(listener)
        : undefined,
    })
    const disposeSlots = registerBrandingSlots(ctx, runtime)
    const getOptional = (name) => {
      try {
        if (typeof ctx.get === 'function') return ctx.get(name)
      } catch { /* optional service is unavailable */ }
      return ctx[name]
    }
    const documentMeta = createDocumentMetaRuntime({
      runtime,
      getTheme: () => getOptional('theme')?.getTheme?.(),
      subscribeTheme: typeof ctx.on === 'function'
        ? (listener) => ctx.on('theme/change', listener)
        : undefined,
    })
    const presence = createAccountPresenceStore()
    const settingsVisibility = createAccountSettingsVisibility({
      runtime,
      slots: ctx.slots,
      getNavigation: () => getOptional('settingsNavigation'),
      getAccountSignedIn: () => presence.getSnapshot().authorized,
    })
    let disposeEntry
    let disposeSection
    let disposeIcon
    let disposeOnboarding
    let disposed = false

    const disposeAccountSlots = () => {
      try { disposeEntry?.() } catch { /* entry already released */ }
      disposeEntry = undefined
      try { disposeIcon?.() } catch { /* entry already released */ }
      disposeIcon = undefined
      try { disposeOnboarding?.() } catch { /* entry already released */ }
      disposeOnboarding = undefined
      try { disposeSection?.() } catch { /* entry already released */ }
      disposeSection = undefined
    }

    const subscribeBranding = (listener) => runtime.subscribe(listener)
    const getBrandingSnapshot = () => runtime.getSnapshot()

    function useBrandingSnapshot() {
      return React.useSyncExternalStore(subscribeBranding, getBrandingSnapshot, getBrandingSnapshot)
    }

    function BoundAccountOnboarding(props) {
      const activeLocale = ctx.locale.getSnapshot().active
      const branding = useBrandingSnapshot()
      return (
        <AccountOnboarding
          {...props}
          presence={presence}
          locale={activeLocale}
          loginCopy={branding?.loginCopy}
          appName={branding?.name}
        />
      )
    }

    function BoundAccountPage(props) {
    const activeLocale = ctx.locale.getSnapshot().active
    const branding = useBrandingSnapshot()
    return <AccountPage {...props} locale={activeLocale} loginCopy={branding?.loginCopy} appName={branding?.name} />
  }

    function BoundAccountLauncher(props) {
      const branding = useBrandingSnapshot()
      const activeLocale = ctx.locale.getSnapshot().active
      return (
        <AccountLauncher
          {...props}
          t={props.t}
          locale={activeLocale}
          branding={branding}
          presence={presence}
        />
      )
    }

    const syncAccountSlots = () => {
      const snapshot = runtime.getSnapshot()
      const custom = Boolean(snapshot?.configured && isCustomAccountEntry(snapshot?.ui))
      if (custom && !disposeSection) {
        disposeSection = ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-customizer-account',
          order: 50,
          label: () => {
            const active = ctx.locale.getSnapshot().active
            return localeDicts[active]?.['account.nav'] || localeDicts.en['account.nav']
          },
          locale: NS,
        }, BoundAccountPage))
        disposeIcon = ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'dsh-customizer-account',
        }, BoundAccountIcon))
        disposeEntry = ctx.slots.inject('settings.launcher', () => ctx.slots.register({
          name: 'settings.launcher',
          priority: -100,
          locale: NS,
        }, BoundAccountLauncher))
        disposeOnboarding = ctx.slots.inject('settings.onboarding', () => ctx.slots.register({
          name: 'settings.onboarding',
          id: 'dsh-customizer-custom-account',
          order: -50,
          locale: NS,
        }, BoundAccountOnboarding))
      } else if (!custom && disposeSection) {
        disposeAccountSlots()
      }
    }

    let lastCustom = null
    const unsubscribeRuntime = runtime.subscribe(() => {
      const snapshot = runtime.getSnapshot()
      const custom = Boolean(snapshot?.configured && isCustomAccountEntry(snapshot?.ui))
      syncAccountSlots()
      settingsVisibility.refresh()
      if (custom !== lastCustom) {
        lastCustom = custom
        void presence.refresh()
      }
    })
    const unsubscribePresence = presence.subscribe(() => {
      settingsVisibility.refresh()
    })
    syncAccountSlots()
    void presence.start()
    void runtime.start().then(() => {
      if (disposed) return
      syncAccountSlots()
      settingsVisibility.refresh()
    })
    return () => {
      disposed = true
      try { unsubscribeRuntime?.() } catch { /* already detached */ }
      try { unsubscribePresence?.() } catch { /* already detached */ }
      try { presence.dispose() } catch { /* already disposed */ }
      try { settingsVisibility.dispose() } catch { /* restore what remains below */ }
      disposeAccountSlots()
      try { documentMeta.dispose() } catch { /* keep tearing down */ }
      try { disposeSlots() } catch { /* keep tearing down */ }
      try { runtime.dispose() } catch { /* already disposed */ }
    }
  }, 'dsh-customizer: applied branding and account surfaces')

  function BoundConfigPage(props) {
    const activeLocale = ctx.locale.getSnapshot().active
    return (
      <>
        <style>{css}{controlsCss}{desktopIconCss}</style>
        <ConfigPage {...props} locale={activeLocale} />
      </>
    )
  }

  function BoundAccountIcon(props) {
    return <AccountIcon {...props} />
  }

  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PACKAGE_NAME,
    locale: NS,
  }, BoundConfigPage))
}
