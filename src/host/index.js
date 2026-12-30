import { normalizePluginConfig } from '../shared/config-model.js'
import { resolveLocalizedText } from '../shared/localize.js'
import { createAccountService } from './auth/account-service.js'
import { createConfigService } from './config-service.js'
import { createDesktopIconService } from './desktop-icon/service.js'
import { resolveDataDir } from './paths.js'
import { createRoutes } from './routes.js'
import { getPublicDocs } from './public-docs.js'
import { createLifecycle } from './state/lifecycle.js'

function environmentKeyFor(rawConfig) {
  const normalized = normalizePluginConfig(rawConfig || {})
  if (normalized.serviceUrl) return `server:${normalized.serviceUrl}`
  const manual = normalized.manual
  return [
    'manual',
    manual.auth.clientId,
    manual.auth.authorizationUrl,
    manual.auth.tokenUrl,
    manual.auth.revocationUrl,
    manual.auth.sessionRevokeUrl,
    manual.api.entitlementsUrl,
  ].join('|')
}

/**
 * Host half of the bundle. Routes exist only while the credential store,
 * WebServer and the profile config editor are available; headless
 * compositions stay untouched.
 */
export function apply(ctx, config = {}) {
  const dataDir = resolveDataDir()
  const docs = getPublicDocs()
  const entry = ctx.fiber?.entry
  const logger = ctx.logger ?? console
  const getAttachments = () => (typeof ctx.get === 'function' ? ctx.get('attachments') : undefined)
  const getRawConfig = () => config || {}

  if (typeof ctx.inject !== 'function') return
  ctx.inject(['credentials', 'webServer', 'configEditor'], (scope) => {
    const service = createConfigService({
      configEditor: scope.configEditor,
      entry,
      getRawConfig,
      dataDir,
      attachments: getAttachments(),
      logger,
    })
    const getService = (name) => (typeof scope.get === 'function' ? scope.get(name) : undefined)
    const account = createAccountService({
      resolveRuntimeConfig: async (acceptLanguage) => {
        const state = await service.getState(acceptLanguage)
        const effective = state?.effective
        const effectiveConfig = effective?.config
        if (!effectiveConfig || !effectiveConfig.auth || !effectiveConfig.api?.entitlementsUrl) {
          return {
            ok: false,
            code: effective?.error?.code || 'AUTH_CONFIG_MISSING',
          }
        }
        const normalized = normalizePluginConfig(getRawConfig())
        return {
          ok: true,
          serviceUrl: normalized.serviceUrl,
          trustedOrigins: normalized.trustedOrigins,
          manual: !normalized.serviceUrl,
          clientId: effectiveConfig.auth.clientId,
          scopes: Array.isArray(effectiveConfig.auth.scopes) ? effectiveConfig.auth.scopes : [],
          authorizationUrl: effectiveConfig.auth.authorizationUrl,
          tokenUrl: effectiveConfig.auth.tokenUrl,
          revocationUrl: effectiveConfig.auth.revocationUrl,
          sessionRevokeUrl: effectiveConfig.auth.sessionRevokeUrl,
          entitlementsUrl: effectiveConfig.api.entitlementsUrl,
          intervalSeconds: effectiveConfig.sync?.intervalSeconds ?? 300,
          brandName: resolveLocalizedText(effectiveConfig.branding?.name, acceptLanguage).trim(),
        }
      },
      getEnvironmentKey: () => environmentKeyFor(getRawConfig()),
      getOrigin: () => scope.webServer.getOrigin(),
      onWebRequest: (listener) => (
        typeof scope.on === 'function' ? scope.on('webserver/request', listener) : () => {}
      ),
      getCredentials: () => getService('credentials'),
      getAttachments,
      getLlm: () => getService('llm'),
      getMcpManager: () => getService('mcpManager'),
      getSkills: () => getService('skills'),
      getDefaultModel: () => getService('agentDefaultModel'),
      logger,
    })
    const routes = createRoutes({
      service,
      account,
      desktopIcon: createDesktopIconService({
        dataDir,
        getState: (acceptLanguage) => service.getState(acceptLanguage),
        logger,
      }),
      dataDir,
      getDocs: () => docs,
      getAttachments,
      logger,
    })
    const lifecycle = createLifecycle({ logger })
    for (const route of routes) {
      lifecycle.add(scope.webServer.register(route))
    }
    lifecycle.add(() => account.dispose())
    scope.effect(() => () => lifecycle.disposeAll(), 'dsh-customizer: lifecycle')
    const initialized = account.init()
    initialized.catch((error) => {
      logger?.warn?.(`[dsh-customizer] account init failed (${error?.code || 'error'})`)
    })
  })
}
