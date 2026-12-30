/** Strict validation of the employee entitlements snapshot (contract v1). */

import { isPlainObject, normalizeLocalizedText, validateLocalizedText } from './localize.js'
import { validateTrustedEndpoint, validateUrl } from './url-policy.js'

export const MAX_ENTITLEMENTS_BYTES = 4 * 1024 * 1024
export const MAX_SKILL_CONTENT_LENGTH = 262144
export const MAX_SKILL_RESOURCES = 50
export const MAX_SKILLS = 50
export const MAX_MCP_SERVERS = 8
export const MAX_NOTICES = 20
export const MAX_MODELS = 100

const PROVIDER_PATTERN = /^[a-z][a-z0-9-]{0,31}$/
const SERVER_ID_PATTERN = /^[a-z][a-z0-9-]{0,31}$/
const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const NOTICE_CODE_PATTERN = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/
const RFC3339_SECONDS_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const SEVERITIES = ['info', 'warning', 'error']

function invalid(code, field) {
  return { ok: false, code, field }
}

/** Count Unicode code points (UTF-16 surrogate pairs count once). */
export function codePointLength(value) {
  const text = String(value)
  let count = 0
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) i++
    }
    count++
  }
  return count
}

export function isRfc3339Seconds(value) {
  if (typeof value !== 'string' || !RFC3339_SECONDS_PATTERN.test(value)) return false
  const time = Date.parse(value)
  return Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 19) + 'Z' === value
}

export function validateResourcePath(value) {
  if (typeof value !== 'string') return { ok: false, code: 'ENTITLEMENTS_INVALID_FIELD' }
  const length = codePointLength(value)
  if (length < 1 || length > 256) return { ok: false, code: 'ENTITLEMENTS_INVALID_FIELD' }
  if (value.startsWith('/') || value.includes('\\') || value.includes('\0')) {
    return { ok: false, code: 'ENTITLEMENTS_INVALID_FIELD' }
  }
  const segments = value.split('/')
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return { ok: false, code: 'ENTITLEMENTS_INVALID_FIELD' }
  }
  return { ok: true }
}

function endpoint(value, field, context) {
  if (typeof value !== 'string' || value.length === 0) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  if (value.length > 2048) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  if (context.manual) {
    const parsed = validateUrl(value, { required: true, codePrefix: 'URL' })
    if (!parsed.ok) return invalid(parsed.code, field)
    if (parsed.url.href.length > 2048) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
    return { ok: true, value: parsed.url.href }
  }
  const parsed = validateTrustedEndpoint(value, {
    serviceUrl: context.serviceUrl,
    trustedOrigins: context.trustedOrigins,
    required: true,
  })
  if (!parsed.ok) return invalid(parsed.code === 'UNTRUSTED_ORIGIN' ? 'UNTRUSTED_ORIGIN' : parsed.code, field)
  if (parsed.url.href.length > 2048) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  return { ok: true, value: parsed.url.href }
}

/**
 * The model endpoint is an official provider API configured by the custom system admin,
 * not a custom-system endpoint. It may be cross-origin; HTTPS (or loopback HTTP for
 * local development) and URL safety still apply.
 */
function modelEndpoint(value, field) {
  if (typeof value !== 'string' || value.length === 0) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  if (value.length > 2048) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  const parsed = validateUrl(value, {
    required: true,
    codePrefix: 'URL',
    forbidQuery: true,
    forbidFragment: true,
  })
  if (!parsed.ok) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  if (parsed.url.href.length > 2048) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  return { ok: true, value: parsed.url.href }
}

function text(value, field, required = false) {
  if (value === undefined) {
    return required ? invalid('ENTITLEMENTS_INVALID_FIELD', field) : { ok: true, value: undefined }
  }
  if (!isPlainObject(value)) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  const error = validateLocalizedText(value, { required: true })
  if (error) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  return { ok: true, value: normalizeLocalizedText(value) }
}

function normalizeModel(raw, context) {
  if (!isPlainObject(raw)) return invalid('ENTITLEMENTS_INVALID_FIELD', 'model')
  if (typeof raw.provider !== 'string' || !PROVIDER_PATTERN.test(raw.provider)) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.provider')
  }
  if (typeof raw.protocol !== 'string' || raw.protocol.length === 0 || raw.protocol.length > 100) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.protocol')
  }
  if (typeof raw.token !== 'string' || raw.token.length === 0) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.token')
  }
  const baseUrl = modelEndpoint(raw.baseUrl, 'model.baseUrl')
  if (!baseUrl.ok) return baseUrl
  if (raw.expiresAt !== undefined && !isRfc3339Seconds(raw.expiresAt)) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.expiresAt')
  }
  const displayName = text(raw.displayName, 'model.displayName')
  if (!displayName.ok) return displayName
  if (!Array.isArray(raw.models) || raw.models.length < 1 || raw.models.length > MAX_MODELS) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.models')
  }
  const ids = new Set()
  const models = []
  for (let i = 0; i < raw.models.length; i++) {
    const item = raw.models[i]
    const field = `model.models[${i}]`
    if (!isPlainObject(item)) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
    if (typeof item.id !== 'string' || item.id.length === 0 || ids.has(item.id)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.id`)
    }
    ids.add(item.id)
    const modelDisplayName = text(item.displayName, `${field}.displayName`)
    if (!modelDisplayName.ok) return modelDisplayName
    if (item.contextWindow !== undefined && (!Number.isInteger(item.contextWindow) || item.contextWindow <= 0)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.contextWindow`)
    }
    if (item.maxTokens !== undefined && (!Number.isInteger(item.maxTokens) || item.maxTokens <= 0)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.maxTokens`)
    }
    let badge
    if (item.badge !== undefined) {
      if (!isPlainObject(item.badge)) return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.badge`)
      const badgeText = text(item.badge.text, `${field}.badge.text`, true)
      if (!badgeText.ok) return badgeText
      if (!['neutral', 'info', 'success', 'warning'].includes(item.badge.tone)) {
        return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.badge.tone`)
      }
      badge = { text: badgeText.value, tone: item.badge.tone }
    }
    const normalized = { id: item.id }
    if (modelDisplayName.value) normalized.displayName = modelDisplayName.value
    if (item.contextWindow !== undefined) normalized.contextWindow = item.contextWindow
    if (item.maxTokens !== undefined) normalized.maxTokens = item.maxTokens
    if (badge !== undefined) normalized.badge = badge
    models.push(normalized)
  }
  if (typeof raw.defaultModel !== 'string' || !ids.has(raw.defaultModel)) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'model.defaultModel')
  }
  const model = {
    provider: raw.provider,
    protocol: raw.protocol,
    baseUrl: baseUrl.value,
    token: raw.token,
    defaultModel: raw.defaultModel,
    models,
  }
  if (displayName.value) model.displayName = displayName.value
  if (raw.expiresAt !== undefined) model.expiresAt = raw.expiresAt
  return { ok: true, value: model }
}

function normalizeMcpServers(raw, context) {
  if (!Array.isArray(raw) || raw.length > MAX_MCP_SERVERS) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'mcpServers')
  }
  const ids = new Set()
  const servers = []
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i]
    const field = `mcpServers[${i}]`
    if (!isPlainObject(item)) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
    if (typeof item.id !== 'string' || !SERVER_ID_PATTERN.test(item.id) || ids.has(item.id)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.id`)
    }
    ids.add(item.id)
    const url = endpoint(item.url, `${field}.url`, context)
    if (!url.ok) return url
    if (typeof item.token !== 'string' || item.token.length === 0) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.token`)
    }
    if (!isRfc3339Seconds(item.expiresAt)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.expiresAt`)
    }
    const displayName = text(item.displayName, `${field}.displayName`)
    if (!displayName.ok) return displayName
    const normalized = {
      id: item.id,
      url: url.value,
      token: item.token,
      expiresAt: item.expiresAt,
    }
    if (displayName.value) normalized.displayName = displayName.value
    servers.push(normalized)
  }
  return { ok: true, value: servers }
}

function normalizeSkillResources(raw, field) {
  if (raw === undefined) return { ok: true, value: undefined }
  if (!Array.isArray(raw) || raw.length > MAX_SKILL_RESOURCES) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', field)
  }
  const paths = new Set()
  const resources = []
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i]
    const itemField = `${field}[${i}]`
    if (!isPlainObject(item)) return invalid('ENTITLEMENTS_INVALID_FIELD', itemField)
    const pathCheck = validateResourcePath(item.path)
    if (!pathCheck.ok || paths.has(item.path)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${itemField}.path`)
    }
    paths.add(item.path)
    if (typeof item.mediaType !== 'string' || item.mediaType.length < 1 || item.mediaType.length > 200) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${itemField}.mediaType`)
    }
    if (typeof item.content !== 'string' || codePointLength(item.content) > MAX_SKILL_CONTENT_LENGTH) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${itemField}.content`)
    }
    resources.push({ path: item.path, mediaType: item.mediaType, content: item.content })
  }
  return { ok: true, value: resources }
}

function normalizeSkills(raw) {
  if (!Array.isArray(raw) || raw.length > MAX_SKILLS) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'skills')
  }
  const names = new Set()
  const skills = []
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i]
    const field = `skills[${i}]`
    if (!isPlainObject(item)) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
    if (
      typeof item.name !== 'string'
      || item.name.length < 1
      || item.name.length > 64
      || !SKILL_NAME_PATTERN.test(item.name)
      || names.has(item.name)
    ) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.name`)
    }
    names.add(item.name)
    if (typeof item.version !== 'string' || !SEMVER_PATTERN.test(item.version)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.version`)
    }
    const description = text(item.description, `${field}.description`, true)
    if (!description.ok) return description
    const whenToUse = text(item.whenToUse, `${field}.whenToUse`)
    if (!whenToUse.ok) return whenToUse
    if (
      typeof item.content !== 'string'
      || codePointLength(item.content) < 1
      || codePointLength(item.content) > MAX_SKILL_CONTENT_LENGTH
    ) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.content`)
    }
    const resources = normalizeSkillResources(item.resources, `${field}.resources`)
    if (!resources.ok) return resources
    const skill = {
      name: item.name,
      version: item.version,
      description: description.value,
      content: item.content,
    }
    if (whenToUse.value) skill.whenToUse = whenToUse.value
    if (resources.value !== undefined) skill.resources = resources.value
    skills.push(skill)
  }
  return { ok: true, value: skills }
}

function normalizeNotices(raw) {
  if (raw === undefined) return { ok: true, value: [] }
  if (!Array.isArray(raw) || raw.length > MAX_NOTICES) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'notices')
  }
  const notices = []
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i]
    const field = `notices[${i}]`
    if (!isPlainObject(item)) return invalid('ENTITLEMENTS_INVALID_FIELD', field)
    if (typeof item.code !== 'string' || !NOTICE_CODE_PATTERN.test(item.code)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.code`)
    }
    if (!SEVERITIES.includes(item.severity)) {
      return invalid('ENTITLEMENTS_INVALID_FIELD', `${field}.severity`)
    }
    const message = text(item.message, `${field}.message`, true)
    if (!message.ok) return message
    notices.push({ code: item.code, severity: item.severity, message: message.value })
  }
  return { ok: true, value: notices }
}

/**
 * Validate a complete entitlements snapshot. Unknown optional fields are
 * ignored; any invalid known field rejects the whole snapshot.
 * @returns {{ok: true, snapshot: object} | {ok: false, code: string, field?: string}}
 */
export function validateEntitlements(raw, {
  serviceUrl = '',
  trustedOrigins = [],
  manual = false,
} = {}) {
  if (!isPlainObject(raw)) return invalid('ENTITLEMENTS_INVALID', 'response')
  if (!Object.hasOwn(raw, 'revision') || !Number.isInteger(raw.revision) || raw.revision < 1) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'revision')
  }
  if (!isPlainObject(raw.user)) return invalid('ENTITLEMENTS_INVALID_FIELD', 'user')
  if (typeof raw.user.id !== 'string' || raw.user.id.length === 0) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'user.id')
  }
  if (typeof raw.user.displayName !== 'string' || raw.user.displayName.length === 0) {
    return invalid('ENTITLEMENTS_INVALID_FIELD', 'user.displayName')
  }
  const context = { serviceUrl, trustedOrigins, manual }
  const user = { id: raw.user.id, displayName: raw.user.displayName }
  if (raw.user.avatarUrl !== undefined) {
    const avatar = endpoint(raw.user.avatarUrl, 'user.avatarUrl', context)
    if (!avatar.ok) return avatar
    user.avatarUrl = avatar.value
  }
  if (raw.user.contact !== undefined) {
    if (typeof raw.user.contact !== 'string') return invalid('ENTITLEMENTS_INVALID_FIELD', 'user.contact')
    user.contact = raw.user.contact
  }
  if (!Object.hasOwn(raw, 'model')) return invalid('ENTITLEMENTS_INVALID_FIELD', 'model')
  let model = null
  if (raw.model !== null) {
    const modelCheck = normalizeModel(raw.model, context)
    if (!modelCheck.ok) return modelCheck
    model = modelCheck.value
  }
  if (!Object.hasOwn(raw, 'mcpServers')) return invalid('ENTITLEMENTS_INVALID_FIELD', 'mcpServers')
  const mcpServers = normalizeMcpServers(raw.mcpServers, context)
  if (!mcpServers.ok) return mcpServers
  if (!Object.hasOwn(raw, 'skills')) return invalid('ENTITLEMENTS_INVALID_FIELD', 'skills')
  const skills = normalizeSkills(raw.skills)
  if (!skills.ok) return skills
  const notices = normalizeNotices(raw.notices)
  if (!notices.ok) return notices
  return {
    ok: true,
    snapshot: {
      revision: raw.revision,
      user,
      model,
      mcpServers: mcpServers.value,
      skills: skills.value,
      notices: notices.value,
    },
  }
}

/** Remove credentials before a snapshot is retained or shown; tokens live only in ctx.credentials. */
export function sanitizeSnapshot(snapshot) {
  if (!snapshot) return null
  let model = null
  if (snapshot.model) {
    const { token: _token, ...modelInfo } = snapshot.model
    model = {
      ...modelInfo,
      ...(modelInfo.displayName ? { displayName: modelInfo.displayName } : {}),
      models: modelInfo.models.map((item) => ({ ...item })),
    }
  }
  return {
    revision: snapshot.revision,
    user: { ...snapshot.user },
    model,
    mcpServers: snapshot.mcpServers.map((server) => ({
      id: server.id,
      url: server.url,
      expiresAt: server.expiresAt,
      ...(server.displayName ? { displayName: server.displayName } : {}),
    })),
    skills: snapshot.skills.map((skill) => ({
      ...skill,
      ...(skill.resources ? { resources: skill.resources.map((r) => ({ ...r })) } : {}),
    })),
    notices: snapshot.notices.map((notice) => ({ ...notice })),
  }
}

/** Classify an incoming revision against the last applied one. */
export function classifyRevision(lastRevision, nextRevision) {
  if (lastRevision === null || lastRevision === undefined) return 'initial'
  if (nextRevision === lastRevision) return 'same'
  if (nextRevision < lastRevision) return 'stale'
  return 'newer'
}

export function isOpenAiCompletionsModel(model) {
  return Boolean(model && model.protocol === 'openai-completions')
}
