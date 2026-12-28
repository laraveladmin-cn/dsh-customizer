import React from 'react'

import { PACKAGE_NAME } from '../shared/constants.js'
import { createBrandingStore } from './branding-store.js'
import { registerBrandingSlots } from './branding/registration.js'
import { ConfigPage } from './pages/ConfigPage.jsx'
import css from './styles/config.css'
import controlsCss from './styles/controls.css'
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
    void runtime.start()
    return () => {
      disposeSlots()
      runtime.dispose()
    }
  }, 'dsh-customizer: applied branding')

  function BoundConfigPage(props) {
    const activeLocale = ctx.locale.getSnapshot().active
    return (
      <>
        <style>{css}{controlsCss}</style>
        <ConfigPage {...props} locale={activeLocale} />
      </>
    )
  }

  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PACKAGE_NAME,
    locale: NS,
  }, BoundConfigPage))
}
