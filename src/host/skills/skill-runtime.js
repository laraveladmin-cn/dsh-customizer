import { localizedTextDefault } from '../../shared/localize.js'

export const SKILL_PROVIDER_NAME = 'dsh-customizer'

function cloneResources(resources) {
  return Array.isArray(resources)
    ? resources.map((resource) => ({
      path: resource.path,
      mediaType: resource.mediaType,
      content: resource.content,
    }))
    : []
}

function cloneSkill(skill) {
  const copy = {
    name: skill.name,
    version: skill.version,
    description: {
      default: skill.description.default,
      ...(skill.description.translations ? { translations: { ...skill.description.translations } } : {}),
    },
    content: skill.content,
    resources: cloneResources(skill.resources),
  }
  if (skill.whenToUse) {
    copy.whenToUse = {
      default: skill.whenToUse.default,
      ...(skill.whenToUse.translations ? { translations: { ...skill.whenToUse.translations } } : {}),
    }
  }
  return copy
}

function invocationPolicy() {
  return { modelInvocable: true, userInvocable: true }
}

/**
 * Skill provider over the current account's fully validated entitlement
 * snapshot. Never writes the user's personal skill directory.
 */
export function createSkillRuntime({ getSkills, logger } = {}) {
  let skillsSnapshot = []
  let signature = null
  let sessionId = null
  let revision = null
  let disposeProvider = null
  let control = null
  let disposed = false

  function warn(code) {
    logger?.warn?.(`[dsh-customizer] skill runtime (${code || 'error'})`)
  }

  function candidates() {
    return skillsSnapshot.map((skill) => {
      const resources = cloneResources(skill.resources)
      const candidate = {
        name: skill.name,
        description: localizedTextDefault(skill.description) || skill.name,
        invocation: invocationPolicy(),
        source: 'custom',
        provider: SKILL_PROVIDER_NAME,
        rank: 500,
        locator: { name: skill.name, version: skill.version },
        metadata: { version: skill.version, resources },
      }
      if (skill.whenToUse) candidate.whenToUse = localizedTextDefault(skill.whenToUse) || undefined
      if (candidate.whenToUse === undefined) delete candidate.whenToUse
      candidate.resourceBase = {
        kind: 'opaque',
        description: resources.length > 0
          ? `Embedded resources: ${resources.map((resource) => resource.path).join(', ')}`
          : 'Resources are managed by the connected system entitlement snapshot for this skill.',
      }
      return candidate
    })
  }

  function definitionFor(candidate) {
    if (!candidate || typeof candidate.name !== 'string') return undefined
    const current = skillsSnapshot.find((skill) => skill.name === candidate.name)
    if (!current) return undefined
    const locator = candidate.locator
    if (locator && typeof locator === 'object' && typeof locator.version === 'string'
      && locator.version !== current.version) {
      return undefined
    }
    const resources = cloneResources(current.resources)
    const definition = {
      name: current.name,
      description: localizedTextDefault(current.description) || current.name,
      invocation: invocationPolicy(),
      source: 'custom',
      provider: SKILL_PROVIDER_NAME,
      content: current.content,
      resources,
      metadata: { version: current.version, resources: cloneResources(resources) },
      resourceBase: {
        kind: 'opaque',
        description: resources.length > 0
          ? `Embedded resources: ${resources.map((resource) => resource.path).join(', ')}`
          : 'Resources are managed by the connected system entitlement snapshot for this skill.',
      },
    }
    if (current.whenToUse) definition.whenToUse = localizedTextDefault(current.whenToUse) || undefined
    return definition
  }

  function disposeActiveProvider() {
    const dispose = disposeProvider
    disposeProvider = null
    control = null
    if (!dispose) return
    try { dispose() } catch { warn('SKILL_PROVIDER_DISPOSE_FAILED') }
  }

  function ensureProvider() {
    if (disposeProvider) return true
    const skills = typeof getSkills === 'function' ? getSkills() : undefined
    if (!skills || typeof skills.registerProvider !== 'function') return false
    try {
      const dispose = skills.registerProvider((registrationControl) => {
        control = registrationControl
        return {
          name: SKILL_PROVIDER_NAME,
          list: async () => candidates(),
          get: async (candidate) => definitionFor(candidate),
        }
      })
      disposeProvider = typeof dispose === 'function' ? dispose : () => {}
      return true
    } catch (error) {
      warn(error?.code || 'SKILL_PROVIDER_REGISTER_FAILED')
      return false
    }
  }

  function apply({ snapshot, revision: nextRevision = null, sessionId: nextSessionId = null } = {}) {
    if (disposed) return { ok: false, errorCode: 'DISPOSED' }
    const incoming = Array.isArray(snapshot?.skills) ? snapshot.skills : []
    const next = incoming.map(cloneSkill)
    const nextSignature = JSON.stringify({ sessionId: nextSessionId, revision: nextRevision, skills: next })
    if (nextSignature === signature) return { ok: true, unchanged: true }
    skillsSnapshot = next
    sessionId = nextSessionId
    revision = nextRevision
    signature = nextSignature
    if (next.length === 0) {
      disposeActiveProvider()
      return { ok: true, empty: true }
    }
    ensureProvider()
    try {
      control?.invalidate?.()
    } catch {
      warn('SKILL_INVALIDATE_FAILED')
    }
    return { ok: true }
  }

  function clear() {
    disposeActiveProvider()
    skillsSnapshot = []
    signature = null
    sessionId = null
    revision = null
  }

  function getState() {
    return skillsSnapshot.map((skill) => ({ name: skill.name, version: skill.version }))
  }

  function dispose() {
    if (disposed) return
    disposed = true
    clear()
  }

  return {
    apply,
    clear,
    getState,
    dispose,
    providerName: SKILL_PROVIDER_NAME,
    revision: () => revision,
    sessionId: () => sessionId,
  }
}
