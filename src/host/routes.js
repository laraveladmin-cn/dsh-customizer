import {
  API_BASE,
  ASSET_PATH,
  MAX_IMAGE_BYTES,
} from '../shared/constants.js'
import { HttpError, isTrustedRequest, readBody, readJson, sendBytes, sendJson } from './http.js'
import { uploadAsset, readAsset } from './asset-service.js'

function allowMethods(req, res, methods) {
  if (methods.includes(req.method)) return true
  res.setHeader('allow', methods.join(', '))
  sendJson(res, 405, { ok: false, error: { code: 'METHOD_NOT_ALLOWED' } })
  return false
}

function guarded(handler, logger) {
  return async (req, res) => {
    if (!isTrustedRequest(req)) {
      sendJson(res, 403, { ok: false, error: { code: 'FORBIDDEN' } })
      return
    }
    try {
      await handler(req, res)
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { ok: false, error: { code: error.code, ...error.extra } })
        return
      }
      if (error?.name === 'AccountError' && typeof error.code === 'string' && Number.isInteger(error.status)) {
        sendJson(res, error.status, { ok: false, error: { code: error.code } })
        return
      }
      logger?.warn?.(`[dsh-customizer] route failed (${error?.code || 'error'})`)
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: { code: 'INTERNAL_ERROR' } })
    }
  }
}

function urlOf(req) {
  return new URL(req.url || '/', 'http://localhost')
}

/**
 * Build all routes. `guideFile` is the packaged markdown prompt, so the UI
 * always copies the same source the docs use.
 */
export function createRoutes({ service, account, desktopIcon, dataDir, getDocs, getAttachments, logger = console }) {
  const routes = []

  routes.push({
    name: 'dsh-customizer-api-state',
    kind: 'exact',
    path: `${API_BASE}/api/state`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['GET'])) return
      const acceptLanguage = String(req.headers?.['accept-language'] || '')
      const state = await service.getState(acceptLanguage)
      try {
        await desktopIcon?.reconcileConfiguration?.(state)
      } catch {
        logger?.warn?.('[dsh-customizer] desktop icon config reconcile failed')
      }
      sendJson(res, 200, { ok: true, ...state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-bootstrap',
    kind: 'exact',
    path: `${API_BASE}/api/bootstrap`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      const body = await readJson(req, 64 * 1024)
      const acceptLanguage = String(req.headers?.['accept-language'] || '')
      const result = await service.previewBootstrap({
        serviceUrl: body.serviceUrl,
        trustedOrigins: body.trustedOrigins,
        acceptLanguage,
      })
      sendJson(res, 200, { ok: true, ...result })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-config',
    kind: 'exact',
    path: `${API_BASE}/api/config`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      const body = await readJson(req, 128 * 1024)
      const acceptLanguage = String(req.headers?.['accept-language'] || '')
      let result
      if (body.action === 'apply-server') {
        result = await service.applyServer({
          serviceUrl: body.serviceUrl,
          trustedOrigins: body.trustedOrigins,
          acceptLanguage,
        })
      } else if (body.action === 'apply-manual') {
        result = await service.applyManual({ manual: body.manual })
      } else if (body.action === 'remove') {
        result = await service.removeConfig()
      } else {
        throw new HttpError(400, 'UNKNOWN_ACTION')
      }
      try {
        await desktopIcon?.reconcileConfiguration?.()
      } catch {
        logger?.warn?.('[dsh-customizer] desktop icon config reconcile failed')
      }
      sendJson(res, 200, { ok: true, ...result })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-assets',
    kind: 'exact',
    path: `${API_BASE}/api/assets`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      const url = urlOf(req)
      const kind = url.searchParams.get('kind') || ''
      const name = url.searchParams.get('name') || 'image'
      let bytes
      try {
        bytes = await readBody(req, MAX_IMAGE_BYTES)
      } catch (error) {
        if (error instanceof HttpError && error.code === 'BODY_TOO_LARGE') throw new HttpError(413, 'IMAGE_TOO_LARGE')
        throw error
      }
      const result = await uploadAsset({
        dataDir,
        bytes,
        kind,
        name,
        attachments: getAttachments?.(),
      })
      if (!result.ok) throw new HttpError(400, result.code)
      sendJson(res, 200, { ok: true, ref: result.ref, asset: result.asset })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-docs',
    kind: 'exact',
    path: `${API_BASE}/api/docs`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['GET'])) return
      const docs = typeof getDocs === 'function' ? getDocs() : null
      sendJson(res, 200, {
        ok: true,
        url: typeof docs?.url === 'string' ? docs.url : null,
        version: typeof docs?.version === 'string' ? docs.version : null,
      })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-account-state',
    kind: 'exact',
    path: `${API_BASE}/api/account/state`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['GET'])) return
      if (!account) throw new HttpError(503, 'ACCOUNT_UNAVAILABLE')
      const state = await account.getState()
      sendJson(res, 200, { ok: true, state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-account-start',
    kind: 'exact',
    path: `${API_BASE}/api/account/start`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      if (!account) throw new HttpError(503, 'ACCOUNT_UNAVAILABLE')
      const acceptLanguage = String(req.headers?.['accept-language'] || '')
      const authorizationUrl = await account.start({ acceptLanguage })
      sendJson(res, 200, { ok: true, authorizationUrl })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-account-cancel',
    kind: 'exact',
    path: `${API_BASE}/api/account/cancel`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      if (!account) throw new HttpError(503, 'ACCOUNT_UNAVAILABLE')
      const state = await account.cancel()
      sendJson(res, 200, { ok: true, state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-account-logout',
    kind: 'exact',
    path: `${API_BASE}/api/account/logout`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      if (!account) throw new HttpError(503, 'ACCOUNT_UNAVAILABLE')
      const state = await account.logout()
      sendJson(res, 200, { ok: true, state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-account-sync',
    kind: 'exact',
    path: `${API_BASE}/api/account/sync`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['POST'])) return
      if (!account) throw new HttpError(503, 'ACCOUNT_UNAVAILABLE')
      const acceptLanguage = String(req.headers?.['accept-language'] || '')
      const state = await account.sync({ acceptLanguage })
      sendJson(res, 200, { ok: true, state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-api-desktop-icon',
    kind: 'exact',
    path: `${API_BASE}/api/desktop-icon`,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['GET', 'POST'])) return
      if (!desktopIcon) throw new HttpError(503, 'DESKTOP_ICON_UNAVAILABLE')
      if (req.method === 'GET') {
        sendJson(res, 200, { ok: true, state: await desktopIcon.getStatus() })
        return
      }
      const body = await readJson(req, 16 * 1024)
      let state
      if (body.action === 'apply') state = await desktopIcon.apply()
      else if (body.action === 'restore') state = await desktopIcon.restore()
      else if (body.action === 'cancel') state = await desktopIcon.cancel()
      else throw new HttpError(400, 'DESKTOP_ICON_UNKNOWN_ACTION')
      sendJson(res, 200, { ok: true, state })
    }, logger),
  })

  routes.push({
    name: 'dsh-customizer-assets',
    kind: 'prefix',
    path: ASSET_PATH,
    auth: 'required',
    handler: guarded(async (req, res) => {
      if (!allowMethods(req, res, ['GET'])) return
      const pathname = urlOf(req).pathname
      const id = pathname.startsWith(`${ASSET_PATH}/`) ? pathname.slice(ASSET_PATH.length + 1) : ''
      if (!/^[a-f0-9]{64}$/.test(id)) throw new HttpError(404, 'ASSET_NOT_FOUND')
      const asset = await readAsset(dataDir, id)
      if (!asset) throw new HttpError(404, 'ASSET_NOT_FOUND')
      sendBytes(res, asset.bytes, asset.meta.mime)
    }, logger),
  })

  return routes
}
