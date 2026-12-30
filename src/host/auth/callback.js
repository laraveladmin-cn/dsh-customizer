/** Temporary loopback OAuth callback listener over DSH's webserver/request event. */

import { randomBytes } from 'node:crypto'
import { API_BASE } from '../../shared/constants.js'
import { callbackCopy } from '../../shared/callback-copy.js'
import { safeEqual } from './pkce.js'

export const OAUTH_CALLBACK_PATH = `${API_BASE}/oauth/callback`

const ALLOWED_PARAMS = new Set(['state', 'code', 'error', 'error_description'])

const SECURITY_HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function htmlPage(ok, acceptLanguage = '', brandName = '', nonce = '') {
  const copy = callbackCopy(acceptLanguage, ok, brandName)
  const title = escapeHtml(copy.title)
  const description = escapeHtml(copy.description)
  const brand = escapeHtml(copy.brand)
  const closingTemplate = escapeHtml(copy.closingIn)
  const closingInitial = escapeHtml(copy.closingIn.replace('{seconds}', '10'))
  const closingNow = escapeHtml(copy.closingNow)
  const closeFallback = escapeHtml(copy.closeFallback)
  const status = ok ? 'success' : 'failure'
  const icon = ok
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2 8.8-9.4"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>'
  return [
    '<!doctype html>',
    `<html lang="${copy.htmlLang}" dir="${copy.rtl ? 'rtl' : 'ltr'}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    '<meta name="robots" content="noindex">',
    `<title>${title}</title>`,
    '<style>',
    ':root{color-scheme:light dark;--bg:#ffffff;--text:#101828;--muted:#667085;--ok:#067647;--ok-bg:#ecfdf3;--fail:#b42318;--fail-bg:#fef3f2}',
    '@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--text:#f2f4f7;--muted:#98a2b3;--ok:#75e0a7;--ok-bg:rgba(6,118,71,.18);--fail:#fda29b;--fail-bg:rgba(180,35,24,.18)}}',
    '*{box-sizing:border-box}',
    'html,body{min-height:100%}',
    'body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans","PingFang SC","Microsoft YaHei",sans-serif;line-height:1.5;-webkit-font-smoothing:antialiased}',
    `body.is-success{--status:var(--ok);--status-bg:var(--ok-bg)}body.is-failure{--status:var(--fail);--status-bg:var(--fail-bg)}`,
    '.card{width:min(100%,520px);padding:24px;text-align:center}',
    '.brand{margin:0 0 32px;color:var(--muted);font-size:14px;font-weight:500}',
    '.mark{display:grid;place-items:center;width:60px;height:60px;margin:0 auto;border-radius:50%;background:var(--status-bg);color:var(--status)}',
    '.mark svg{width:30px;height:30px}',
    'h1{margin:24px 0 0;font-size:32px;font-weight:600;line-height:1.3;letter-spacing:-.015em;overflow-wrap:anywhere}',
    '.message{margin:12px auto 0;max-width:30em;color:var(--muted);font-size:15px;line-height:1.6;overflow-wrap:anywhere}',
    '.countdown{margin:10px 0 0;color:var(--muted);font-size:12.5px;line-height:1.5}',
    '@media (max-width:480px){body{padding:16px}h1{font-size:26px}}',
    '</style>',
    '</head>',
    `<body class="is-${status}">`,
    '<main>',
    `<section class="card" role="status" aria-live="polite"><p class="brand">${brand}</p><div class="mark">${icon}</div><h1>${title}</h1><p class="message">${description}</p>${ok ? `<p class="countdown" id="dc-countdown" data-template="${closingTemplate}" data-closing="${closingNow}" data-fallback="${closeFallback}" aria-live="polite">${closingInitial}</p>` : ''}</section>`,
    ok
      ? `<script nonce="${escapeHtml(nonce)}">(function(){var el=document.getElementById('dc-countdown');if(!el)return;var template=el.getAttribute('data-template')||'';var deadline=Date.now()+10000;var timer=setInterval(function(){var left=Math.max(0,Math.ceil((deadline-Date.now())/1000));if(left>0){el.textContent=template.replace('{seconds}',String(left));return;}clearInterval(timer);el.textContent=el.getAttribute('data-closing')||'';try{window.close();}catch(e){}setTimeout(function(){el.textContent=el.getAttribute('data-fallback')||'';},700);},200);})();</script>`
      : '',
    '</main>',
    '</body>',
    '</html>',
  ].join('')
}

function respondHtml(res, status, ok, acceptLanguage = '', brandName = '') {
  const nonce = randomBytes(16).toString('base64')
  const body = htmlPage(ok, acceptLanguage, brandName, nonce)
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`,
    'content-type': 'text/html; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function respondText(res, status, message) {
  const body = `${message}\n`
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'content-type': 'text/plain; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function parseRequestUrl(req, origin) {
  try {
    return new URL(req.url ?? '/', origin)
  } catch {
    return null
  }
}

/** Extract and validate the callback query without echoing values. */
export function inspectCallbackUrl(url, { state }) {
  if (!(url instanceof URL)) return { ok: false, status: 400 }
  if (!state) return { ok: false, status: 400 }
  for (const key of url.searchParams.keys()) {
    if (!ALLOWED_PARAMS.has(key)) return { ok: false, status: 400 }
  }
  const states = url.searchParams.getAll('state')
  const codes = url.searchParams.getAll('code')
  const errors = url.searchParams.getAll('error')
  const descriptions = url.searchParams.getAll('error_description')
  if (states.length !== 1 || codes.length > 1 || errors.length > 1 || descriptions.length > 1) {
    return { ok: false, status: 400 }
  }
  if (!safeEqual(states[0], state)) return { ok: false, status: 400 }
  const hasCode = codes.length === 1
  const hasError = errors.length === 1
  if (hasCode === hasError) return { ok: false, status: 400 }
  if (hasCode) {
    if (!codes[0] || descriptions.length > 0) return { ok: false, status: 400 }
    return { ok: true, kind: 'code', code: codes[0] }
  }
  if (!errors[0]) return { ok: false, status: 400 }
  return { ok: true, kind: 'error', error: errors[0], description: descriptions[0] }
}

/**
 * Register the plugin-scoped callback listener for one authorization attempt.
 * The listener is removed as soon as a valid callback is accepted, and every
 * attempt-scoped check happens inside the handler for late held callbacks.
 */
export function registerCallbackListener({
  onWebRequest,
  callbackOrigin,
  callbackPath = OAUTH_CALLBACK_PATH,
  state,
  acceptLanguage = '',
  brandName = '',
  signal,
  isCurrent,
  onResult,
}) {
  if (typeof onWebRequest !== 'function') return { dispose() {}, handled: false }
  let origin
  try {
    origin = new URL(callbackOrigin)
  } catch {
    throw new TypeError('invalid callback origin')
  }
  let disposed = false
  let claimed = false
  let detach = null

  function dispose() {
    if (disposed) return
    disposed = true
    try { detach?.() } catch { /* ignore */ }
    detach = null
  }

  async function listener(req, res, next) {
    let receivedOrigin
    try {
      receivedOrigin = new URL(`http://${req.headers?.host ?? ''}`)
    } catch {
      await next()
      return
    }
    if (receivedOrigin.origin !== origin.origin) {
      await next()
      return
    }
    const url = parseRequestUrl(req, origin)
    if (!url || url.origin !== origin.origin || url.pathname !== callbackPath) {
      if (url && url.pathname === callbackPath) respondText(res, 400, 'Invalid callback request')
      else await next()
      return
    }
    if (disposed || claimed || signal?.aborted || !isCurrent?.()) {
      respondText(res, 410, 'Authorization attempt is no longer active')
      return
    }
    if (req.method !== 'GET') {
      res.setHeader?.('allow', 'GET')
      respondText(res, 400, 'Invalid callback method')
      return
    }
    const inspected = inspectCallbackUrl(url, { state })
    if (!inspected.ok) {
      respondText(res, inspected.status, 'Invalid callback request')
      return
    }
    if (disposed || claimed || signal?.aborted || !isCurrent?.()) {
      respondText(res, 410, 'Authorization attempt is no longer active')
      return
    }
    claimed = true
    dispose()
    let ok = false
    try {
      const outcome = await onResult(
        inspected.kind === 'code'
          ? { code: inspected.code }
          : { error: inspected.error, description: inspected.description },
      )
      ok = outcome?.ok !== false
    } catch {
      ok = false
    }
    respondHtml(res, 200, ok, acceptLanguage || String(req.headers?.['accept-language'] || ''), brandName)
  }

  const detachReturned = onWebRequest(listener)
  detach = typeof detachReturned === 'function' ? detachReturned : null
  return { dispose, handled: true }
}
