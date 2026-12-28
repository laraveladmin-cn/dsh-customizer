/** Lightweight image sniffing and dimension checks shared by Host upload validation and tests. */

import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  MAX_LOGO_ASPECT_RATIO,
} from './constants.js'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const SVG_FORBIDDEN = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /\son[a-z]+\s*=/i,
  /javascript:/i,
  /<!DOCTYPE/i,
  /<!ENTITY/i,
  /\burl\s*\(/i,
  /href\s*=\s*["']\s*(?:https?:|data:|file:|javascript:)/i,
]

export const FORMAT_META = {
  png: { mime: 'image/png', ext: 'png' },
  jpeg: { mime: 'image/jpeg', ext: 'jpg' },
  webp: { mime: 'image/webp', ext: 'webp' },
  ico: { mime: 'image/x-icon', ext: 'ico' },
  svg: { mime: 'image/svg+xml', ext: 'svg' },
}

function startsWith(bytes, signature, offset = 0) {
  if (bytes.length < offset + signature.length) return false
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[offset + i] !== signature[i]) return false
  }
  return true
}

function readU16BE(bytes, offset) {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function readU16LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

function readU24LE(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16)
}

function readU32LE(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0
}

function sniffPng(bytes) {
  if (!startsWith(bytes, PNG_SIGNATURE)) return null
  if (bytes.length < 24) return { format: 'png', width: 0, height: 0 }
  if (bytes[12] !== 0x49 || bytes[13] !== 0x48 || bytes[14] !== 0x44 || bytes[15] !== 0x52) {
    return { format: 'png', width: 0, height: 0 }
  }
  const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0
  const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0
  return { format: 'png', width, height }
}

function sniffJpeg(bytes) {
  if (!startsWith(bytes, [0xff, 0xd8])) return null
  let offset = 2
  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) { offset += 1; continue }
    while (bytes[offset] === 0xff) offset += 1
    const marker = bytes[offset]
    offset += 1
    if (marker === undefined) break
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (marker === 0xd9 || marker === 0xda) break
    if (offset + 2 > bytes.length) break
    const size = readU16BE(bytes, offset)
    if (size < 2 || offset + size > bytes.length) break
    const isSof = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)
    if (isSof && size >= 7) {
      const height = readU16BE(bytes, offset + 3)
      const width = readU16BE(bytes, offset + 5)
      return { format: 'jpeg', width, height }
    }
    offset += size
  }
  return { format: 'jpeg', width: 0, height: 0 }
}

function sniffWebp(bytes) {
  if (bytes.length < 16 || String.fromCharCode(...bytes.slice(0, 4)) !== 'RIFF' || String.fromCharCode(...bytes.slice(8, 12)) !== 'WEBP') return null
  const chunk = String.fromCharCode(...bytes.slice(12, 16))
  if (chunk === 'VP8X' && bytes.length >= 30) {
    return { format: 'webp', width: readU24LE(bytes, 24) + 1, height: readU24LE(bytes, 27) + 1 }
  }
  if (chunk === 'VP8 ' && bytes.length >= 30 && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return {
      format: 'webp',
      width: readU16LE(bytes, 26) & 0x3fff,
      height: readU16LE(bytes, 28) & 0x3fff,
    }
  }
  if (chunk === 'VP8L' && bytes.length >= 25 && bytes[20] === 0x2f) {
    const bits = readU32LE(bytes, 21)
    return {
      format: 'webp',
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    }
  }
  return { format: 'webp', width: 0, height: 0 }
}

function sniffIco(bytes) {
  if (bytes.length < 6 || readU16LE(bytes, 0) !== 0 || readU16LE(bytes, 2) !== 1) return null
  const count = readU16LE(bytes, 4)
  if (count < 1 || bytes.length < 6 + count * 16) return { format: 'ico', width: 0, height: 0 }
  let width = 0
  let height = 0
  for (let i = 0; i < count; i += 1) {
    const offset = 6 + i * 16
    const w = bytes[offset] === 0 ? 256 : bytes[offset]
    const h = bytes[offset + 1] === 0 ? 256 : bytes[offset + 1]
    if (w * h > width * height) { width = w; height = h }
  }
  return { format: 'ico', width, height }
}

function numericSize(raw) {
  if (!raw) return null
  const value = String(raw).trim()
  const match = /^(\d+(?:\.\d+)?)(?:px)?$/i.exec(value)
  return match ? Math.round(Number(match[1])) : null
}

function sniffSvg(bytes) {
  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  } catch {
    return null
  }
  if (!/<svg[\s>]/i.test(text)) return null
  if (SVG_FORBIDDEN.some((pattern) => pattern.test(text))) return { format: 'svg', width: 0, height: 0, unsafe: true }
  const openTag = /<svg\b[^>]*>/i.exec(text)
  if (!openTag) return { format: 'svg', width: 0, height: 0 }
  const tag = openTag[0]
  const attr = (name) => {
    const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i').exec(tag)
    return match ? match[1] : null
  }
  let width = numericSize(attr('width'))
  let height = numericSize(attr('height'))
  if (!width || !height) {
    const box = String(attr('viewBox') || '').trim().split(/[\s,]+/).map(Number)
    if (box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) {
      width = Math.round(box[2])
      height = Math.round(box[3])
    }
  }
  return { format: 'svg', width: width || 0, height: height || 0 }
}

/** Detect a supported image format from bytes and extract its dimensions. */
export function detectImage(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  for (const sniff of [sniffPng, sniffJpeg, sniffWebp, sniffIco, sniffSvg]) {
    const result = sniff(data)
    if (result) {
      const meta = FORMAT_META[result.format]
      return { ...result, mime: meta.mime, ext: meta.ext }
    }
  }
  return null
}

/** Validate uploaded image bytes against the manual-mode limits. */
export function validateImageBytes(bytes, kind) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  if (data.length === 0) return { ok: false, code: 'IMAGE_EMPTY' }
  if (data.length > MAX_IMAGE_BYTES) return { ok: false, code: 'IMAGE_TOO_LARGE' }
  const detected = detectImage(data)
  if (!detected) return { ok: false, code: 'IMAGE_FORMAT_UNSUPPORTED' }
  if (detected.unsafe) return { ok: false, code: 'IMAGE_SVG_UNSAFE' }
  const allowed = kind === 'logo' ? ['png', 'jpeg', 'webp'] : ['png', 'ico', 'svg']
  if (!allowed.includes(detected.format)) return { ok: false, code: 'IMAGE_FORMAT_UNSUPPORTED' }
  if (!detected.width || !detected.height) return { ok: false, code: 'IMAGE_DIMENSIONS_INVALID' }
  if (Math.max(detected.width, detected.height) > MAX_IMAGE_DIMENSION) {
    return { ok: false, code: 'IMAGE_DIMENSIONS_TOO_LARGE' }
  }
  if (kind === 'logo') {
    const ratio = Math.max(detected.width / detected.height, detected.height / detected.width)
    if (ratio > MAX_LOGO_ASPECT_RATIO) return { ok: false, code: 'IMAGE_ASPECT_INVALID' }
  }
  return {
    ok: true,
    meta: {
      format: detected.format,
      mime: detected.mime,
      ext: detected.ext,
      width: detected.width,
      height: detected.height,
      bytes: data.length,
    },
  }
}
