/** Dynamic single-slot occupancy rules, kept JSX-free for Node tests. */

export const BRAND_SLOT_PRIORITY = -100

/**
 * Keep one single-slot occupant registered only while a brand is active.
 * Releasing the occupant lets DSH's next-priority (built-in) brand return.
 */
export function bindBrandOccupant(runtime, register) {
  let disposeEntry
  const sync = () => {
    const snapshot = runtime.getSnapshot()
    if (snapshot.ready && snapshot.configured && snapshot.name) {
      if (!disposeEntry) disposeEntry = register()
    } else if (disposeEntry) {
      const dispose = disposeEntry
      disposeEntry = undefined
      dispose()
    }
  }
  const unsubscribe = runtime.subscribe(sync)
  sync()
  return () => {
    unsubscribe()
    if (disposeEntry) {
      const dispose = disposeEntry
      disposeEntry = undefined
      dispose()
    }
  }
}

export function registerBrandSlots(ctx, runtime, components) {
  const disposers = [
    ctx.slots.inject('sidebar.brand.mark', () => bindBrandOccupant(runtime, () =>
      ctx.slots.register({
        name: 'sidebar.brand.mark',
        priority: BRAND_SLOT_PRIORITY,
      }, components.SidebarBrandMark))),
    ctx.slots.inject('sidebar.brand.name', () => bindBrandOccupant(runtime, () =>
      ctx.slots.register({
        name: 'sidebar.brand.name',
        priority: BRAND_SLOT_PRIORITY,
      }, components.SidebarBrandName))),
    ctx.slots.inject('conversation.hero.brand.mark', () => bindBrandOccupant(runtime, () =>
      ctx.slots.register({
        name: 'conversation.hero.brand.mark',
        priority: 0,
      }, components.HeroBrandMark))),
  ]
  return () => {
    for (const dispose of disposers.reverse()) {
      try { dispose?.() } catch { /* already disposed with the plugin fiber */ }
    }
  }
}
