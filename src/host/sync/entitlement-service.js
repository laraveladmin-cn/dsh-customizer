import { classifyRevision, sanitizeSnapshot } from '../../shared/entitlements.js'

/**
 * Applies complete validated entitlement snapshots to the runtime
 * reconcilers. Invalid snapshots never reach this service; each runtime is
 * isolated so one capability failure does not abort the others.
 */
export function createEntitlementService({
  modelRuntime,
  mcpRuntime,
  skillRuntime,
  now = () => Date.now(),
  logger,
} = {}) {
  let lastRevision = null
  let lastSuccessAt = null
  let lastSnapshot = null
  let lastErrors = []
  let tail = Promise.resolve()

  function enqueue(task) {
    const run = tail.then(task, task)
    tail = run.then(() => undefined, () => undefined)
    return run
  }

  function warn(code) {
    logger?.warn?.(`[dsh-customizer] entitlement runtime (${code || 'error'})`)
  }

  async function applySnapshotInner(snapshot, { sessionId, environmentKey } = {}) {
    const relation = classifyRevision(lastRevision, snapshot.revision)
    if (relation === 'stale') {
      return { ok: true, relation, applied: false, revision: lastRevision }
    }
    if (relation === 'same') {
      lastSuccessAt = new Date(now()).toISOString()
      return { ok: true, relation, applied: false, idempotent: true, revision: lastRevision }
    }
    const errors = []
    let modelResult = null
    try {
      modelResult = await modelRuntime.apply({
        snapshot,
        sessionId,
        environmentKey,
        revision: snapshot.revision,
      })
    } catch (error) {
      errors.push(error?.code || 'MODEL_APPLY_FAILED')
      warn(error?.code || 'MODEL_APPLY_FAILED')
    }
    try {
      const mcpResult = await mcpRuntime.apply({
        snapshot,
        sessionId,
        environmentKey,
        revision: snapshot.revision,
      })
      if (mcpResult && mcpResult.failures > 0) errors.push('MCP_APPLY_PARTIAL')
    } catch (error) {
      errors.push(error?.code || 'MCP_APPLY_FAILED')
      warn(error?.code || 'MCP_APPLY_FAILED')
    }
    try {
      skillRuntime.apply({ snapshot, revision: snapshot.revision, sessionId })
    } catch (error) {
      errors.push(error?.code || 'SKILL_APPLY_FAILED')
      warn(error?.code || 'SKILL_APPLY_FAILED')
    }
    lastRevision = snapshot.revision
    lastSuccessAt = new Date(now()).toISOString()
    lastSnapshot = sanitizeSnapshot(snapshot)
    lastErrors = errors
    return {
      ok: true,
      relation,
      applied: true,
      revision: lastRevision,
      errors,
      model: modelResult,
      snapshot: lastSnapshot,
    }
  }

  async function clearInner({ extraRefs = [] } = {}) {
    lastRevision = null
    lastSuccessAt = null
    lastSnapshot = null
    lastErrors = []
    const results = await Promise.allSettled([
      Promise.resolve(modelRuntime.clear()),
      Promise.resolve(mcpRuntime.clear({ extraRefs })),
      Promise.resolve(skillRuntime.clear()),
    ])
    for (const result of results) {
      if (result.status === 'rejected') warn(result.reason?.code || 'RUNTIME_CLEAR_FAILED')
    }
  }

  function applySnapshot(snapshot, options) {
    return enqueue(() => applySnapshotInner(snapshot, options))
  }

  function clear(options) {
    return enqueue(() => clearInner(options))
  }

  function getState() {
    return {
      revision: lastRevision,
      lastSuccessAt,
      snapshot: lastSnapshot,
      errors: [...lastErrors],
    }
  }

  return { applySnapshot, clear, getState }
}
