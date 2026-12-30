import { MAX_IMAGE_BYTES } from '../../shared/constants.js'
import { validateImageBytes } from '../../shared/image-meta.js'

const DESKTOP_SVG_FORBIDDEN = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /\son[a-z]+\s*=/i,
  /javascript:/i,
  /<!DOCTYPE/i,
  /<!ENTITY/i,
  /@import/i,
  /xml:base\s*=/i,
  /\burl\s*\(/i,
  /(?:xlink:)?href\s*=\s*["']\s*(?!#)/i,
]

function safeDesktopSvg(bytes) {
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return false
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  } catch {
    return false
  }
  if (!/<svg[\s>]/i.test(text)) return false
  // Local gradient/clip references such as url(#paint0) are static and common
  // in design-tool exports; every other url() remains rejected.
  const normalized = text.replace(/\burl\(\s*(['"]?)#[^)]+\)/gi, 'none')
  return !DESKTOP_SVG_FORBIDDEN.some((pattern) => pattern.test(normalized))
}

/**
 * Validate a Logo for desktop-icon generation. PNG/JPEG/WebP follow the normal
 * logo rules; safe static SVG (including local paint-server references) is
 * additionally accepted on platforms whose asset builder can rasterize it
 * (macOS uses `sips`).
 */
export function validateDesktopLogoBytes(bytes, { allowSvg = false } = {}) {
  const logo = validateImageBytes(bytes, 'logo')
  if (logo.ok) return { ok: true, meta: logo.meta }
  if (!allowSvg) return { ok: false, code: 'DESKTOP_ICON_LOGO_INVALID' }
  if (safeDesktopSvg(bytes)) {
    return {
      ok: true,
      meta: {
        format: 'svg',
        mime: 'image/svg+xml',
        ext: 'svg',
        width: 0,
        height: 0,
        bytes: bytes.length,
      },
    }
  }
  return { ok: false, code: 'DESKTOP_ICON_LOGO_INVALID' }
}
