import { createConfigService } from './config-service.js'
import { resolveDataDir } from './paths.js'
import { createRoutes } from './routes.js'
import { getPublicDocs } from './public-docs.js'

/**
 * Host half of the bundle. Routes exist only while the WebServer and the
 * profile config editor are available; headless compositions stay untouched.
 */
export function apply(ctx, config = {}) {
  const dataDir = resolveDataDir()
  const docs = getPublicDocs()
  const entry = ctx.fiber?.entry
  const logger = ctx.logger ?? console
  const getAttachments = () => (typeof ctx.get === 'function' ? ctx.get('attachments') : undefined)

  if (typeof ctx.inject !== 'function') return
  ctx.inject(['webServer', 'configEditor'], (scope) => {
    const service = createConfigService({
      configEditor: scope.configEditor,
      entry,
      getRawConfig: () => config || {},
      dataDir,
      attachments: getAttachments(),
      logger,
    })
    const routes = createRoutes({
      service,
      dataDir,
      getDocs: () => docs,
      getAttachments,
      logger,
    })
    for (const route of routes) {
      scope.effect(() => scope.webServer.register(route), `dsh-customizer: ${route.name}`)
    }
  })
}
