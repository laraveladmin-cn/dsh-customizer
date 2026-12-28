import {
  ASSET_REF_PATTERN,
  MANUAL_IMAGE_FIELDS,
} from '../shared/constants.js'
import {
  buildManualEffectiveConfig,
  collectAssetRefs,
  createDefaultManualConfig,
  isManualConfigEmpty,
  loginState,
  normalizePluginConfig,
  validateManualInput,
} from '../shared/config-model.js'
import { normalizeTrustedOrigins, validateServiceUrl } from '../shared/url-policy.js'
import { HttpError } from './http.js'
import {
  fetchBootstrap,
  getServerEffective,
  removeServerCache,
  writeServerCache,
} from './bootstrap-service.js'
import { assetExists, pruneAssets } from './asset-service.js'

function manualImageFieldValue(manual, field) {
  const [, group, slot] = field.split('.')
  const value = manual?.branding?.[group]?.[slot]
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Host-side configuration domain. One instance belongs to one activated plugin
 * config; saves that change ordinary fields cause Loader to rebuild it.
 */
export function createConfigService({
  configEditor,
  entry,
  getRawConfig,
  dataDir,
  fetchImpl = fetch,
  attachments,
  logger = console,
} = {}) {
  async function editConfig(mutate) {
    if (!configEditor || !entry) throw new HttpError(503, 'CONFIG_EDITOR_UNAVAILABLE')
    try {
      await configEditor.edit(entry, (current) => mutate(current || {}))
    } catch (error) {
      if (error instanceof HttpError) throw error
      logger?.warn?.(`[dsh-customizer] configuration save failed (${error?.code || 'error'})`)
      throw new HttpError(500, 'CONFIG_SAVE_FAILED')
    }
  }

  async function getState(acceptLanguage = '') {
    const config = normalizePluginConfig(getRawConfig() || {})
    if (config.serviceUrl) {
      const effective = await getServerEffective({
        config,
        dataDir,
        fetchImpl,
        acceptLanguage,
      })
      return { config, effective }
    }
    if (isManualConfigEmpty(config.manual)) {
      return {
        config,
        effective: {
          source: 'manual',
          configured: false,
          config: null,
          login: loginState(config.manual),
        },
      }
    }
    const validated = validateManualInput(config.manual)
    const manualConfig = validated.ok ? buildManualEffectiveConfig(validated.manual) : null
    const effective = {
      source: 'manual',
      configured: Boolean(manualConfig),
      config: manualConfig,
      login: validated.login || loginState(config.manual),
      ...(validated.ok ? {} : { error: { code: 'MANUAL_CONFIG_INVALID', fieldErrors: validated.errors } }),
    }
    return { config, effective }
  }

  async function previewBootstrap({ serviceUrl, trustedOrigins, acceptLanguage = '' } = {}) {
    const urlResult = validateServiceUrl(serviceUrl)
    if (!urlResult.ok) throw new HttpError(400, urlResult.code, { field: 'serviceUrl' })
    const origins = normalizeTrustedOrigins(trustedOrigins)
    if (!origins.ok) throw new HttpError(400, 'TRUSTED_ORIGIN_INVALID', { field: 'trustedOrigins' })
    const result = await fetchBootstrap({
      serviceUrl: serviceUrl.trim(),
      trustedOrigins: origins.origins,
      acceptLanguage,
      fetchImpl,
    })
    if (!result.ok) throw new HttpError(400, result.code, { field: result.field, params: result.params })
    return { preview: { config: result.config, fetchedAt: result.fetchedAt } }
  }

  async function applyServer({ serviceUrl, trustedOrigins, acceptLanguage = '' } = {}) {
    const urlResult = validateServiceUrl(serviceUrl)
    if (!urlResult.ok) throw new HttpError(400, urlResult.code, { field: 'serviceUrl' })
    const origins = normalizeTrustedOrigins(trustedOrigins)
    if (!origins.ok) throw new HttpError(400, 'TRUSTED_ORIGIN_INVALID', { field: 'trustedOrigins' })
    const fetched = await fetchBootstrap({
      serviceUrl: serviceUrl.trim(),
      trustedOrigins: origins.origins,
      acceptLanguage,
      fetchImpl,
    })
    if (!fetched.ok) throw new HttpError(400, fetched.code, { field: fetched.field, params: fetched.params })
    await editConfig((current) => {
      const currentNormalized = normalizePluginConfig(current)
      return {
        ...current,
        serviceUrl: serviceUrl.trim(),
        trustedOrigins: origins.origins,
        manual: currentNormalized.manual,
      }
    })
    try {
      await writeServerCache(dataDir, {
        serviceUrl: serviceUrl.trim(),
        config: fetched.config,
        fetchedAt: fetched.fetchedAt,
      })
    } catch (error) {
      logger?.warn?.(`[dsh-customizer] server cache write failed (${error?.code || 'error'})`)
    }
    return { preview: { config: fetched.config, fetchedAt: fetched.fetchedAt } }
  }

  async function applyManual({ manual } = {}) {
    const validated = validateManualInput(manual)
    if (!validated.ok) {
      throw new HttpError(400, 'VALIDATION_FAILED', { fieldErrors: validated.errors })
    }
    const fieldErrors = {}
    for (const field of MANUAL_IMAGE_FIELDS) {
      const value = manualImageFieldValue(validated.manual, field)
      const match = ASSET_REF_PATTERN.exec(value)
      if (match && !(await assetExists(dataDir, match[1]))) fieldErrors[field] = 'ASSET_NOT_FOUND'
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new HttpError(400, 'VALIDATION_FAILED', { fieldErrors })
    }
    await editConfig((current) => ({
      ...current,
      serviceUrl: '',
      manual: validated.manual,
    }))
    try {
      await removeServerCache(dataDir)
      await pruneAssets(dataDir, collectAssetRefs(validated.manual))
    } catch (error) {
      logger?.warn?.(`[dsh-customizer] cleanup after manual save failed (${error?.code || 'error'})`)
    }
    return { login: validated.login }
  }

  async function removeConfig() {
    await editConfig((current) => ({
      ...current,
      serviceUrl: '',
      trustedOrigins: [],
      manual: createDefaultManualConfig(),
    }))
    try {
      await removeServerCache(dataDir)
      await pruneAssets(dataDir, new Set())
    } catch (error) {
      logger?.warn?.(`[dsh-customizer] cleanup after remove failed (${error?.code || 'error'})`)
    }
    return {}
  }

  return {
    getState,
    previewBootstrap,
    applyServer,
    applyManual,
    removeConfig,
  }
}
