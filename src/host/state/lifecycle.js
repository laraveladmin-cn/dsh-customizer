/** Small unified disposer/registration list with isolated teardown. */

export function createLifecycle({ logger } = {}) {
  const disposers = new Set()

  function add(disposer) {
    if (typeof disposer !== 'function') return () => {}
    disposers.add(disposer)
    return () => {
      if (!disposers.delete(disposer)) return
      try { disposer() } catch (error) {
        logger?.warn?.(`[dsh-customizer] disposer failed (${error?.code || 'error'})`)
      }
    }
  }

  async function disposeAll() {
    const current = [...disposers]
    disposers.clear()
    const results = await Promise.allSettled(current.map(async (disposer) => disposer()))
    for (const result of results) {
      if (result.status === 'rejected') {
        logger?.warn?.(`[dsh-customizer] disposer failed (${result.reason?.code || 'error'})`)
      }
    }
  }

  return { add, disposeAll, size: () => disposers.size }
}
