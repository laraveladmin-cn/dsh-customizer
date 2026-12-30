import { mkdir, rm, writeFile } from 'node:fs/promises'
import { deflateSync, inflateSync } from 'node:zlib'

import { validateImageBytes } from '../../shared/image-meta.js'
import { resolveDesktopIconPaths } from './state.js'

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const ICON_SIZES = [16, 32, 48, 256]

let crcTable
function table() {
  if (crcTable) return crcTable
  crcTable = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    crcTable[n] = c >>> 0
  }
  return crcTable
}

function crc32(buffer) {
  const values = table()
  let crc = 0xffffffff
  for (const byte of buffer) crc = values[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const name = Buffer.from(type, 'latin1')
  const body = Buffer.concat([name, data])
  const out = Buffer.alloc(8 + data.length + 4)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), 8 + data.length)
  return out
}

function paeth(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

/** Decode an 8-bit, non-interlaced PNG into RGBA pixels. */
export function decodePng(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
  if (buffer.length < 33 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) throw new Error('not a PNG')
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  let palette = null
  let transparency = null
  const idat = []
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('latin1', offset + 4, offset + 8)
    const start = offset + 8
    const end = start + length
    if (end + 4 > buffer.length) throw new Error('truncated PNG')
    const data = buffer.subarray(start, end)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === 'PLTE') {
      palette = data
    } else if (type === 'tRNS') {
      transparency = data
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset = end + 4
  }
  if (bitDepth !== 8 || interlace !== 0 || !width || !height) throw new Error('unsupported PNG')
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType]
  if (!channels || (colorType === 3 && !palette)) throw new Error('unsupported PNG color type')
  const rowBytes = width * channels
  const inflated = inflateSync(Buffer.concat(idat))
  if (inflated.length < (rowBytes + 1) * height) throw new Error('truncated PNG data')
  const pixels = Buffer.alloc(rowBytes * height)
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (rowBytes + 1)]
    const rowIn = y * (rowBytes + 1) + 1
    const rowOut = y * rowBytes
    for (let x = 0; x < rowBytes; x += 1) {
      const raw = inflated[rowIn + x]
      const left = x >= channels ? pixels[rowOut + x - channels] : 0
      const up = y > 0 ? pixels[rowOut - rowBytes + x] : 0
      const upLeft = y > 0 && x >= channels ? pixels[rowOut - rowBytes + x - channels] : 0
      let value
      if (filter === 0) value = raw
      else if (filter === 1) value = raw + left
      else if (filter === 2) value = raw + up
      else if (filter === 3) value = raw + ((left + up) >> 1)
      else if (filter === 4) value = raw + paeth(left, up, upLeft)
      else throw new Error('unsupported PNG filter')
      pixels[rowOut + x] = value & 0xff
    }
  }
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i += 1) {
    const p = i * channels
    const out = i * 4
    if (colorType === 0 || colorType === 4) {
      const value = pixels[p]
      const alpha = colorType === 4 ? pixels[p + 1] : 255
      rgba[out] = value
      rgba[out + 1] = value
      rgba[out + 2] = value
      rgba[out + 3] = alpha
    } else if (colorType === 2 || colorType === 6) {
      rgba[out] = pixels[p]
      rgba[out + 1] = pixels[p + 1]
      rgba[out + 2] = pixels[p + 2]
      rgba[out + 3] = colorType === 6 ? pixels[p + 3] : 255
    } else {
      const index = pixels[p]
      rgba[out] = palette[index * 3] || 0
      rgba[out + 1] = palette[index * 3 + 1] || 0
      rgba[out + 2] = palette[index * 3 + 2] || 0
      rgba[out + 3] = transparency && index < transparency.length ? transparency[index] : 255
    }
  }
  return { width, height, data: rgba }
}

/** Encode RGBA pixels as a PNG. */
export function encodePngImage(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4).copy(raw, y * (width * 4 + 1) + 1)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/** Fit an RGBA image into a white square. */
export function fitSquare(image, size) {
  const out = new Uint8Array(size * size * 4).fill(255)
  const scale = Math.min(size / image.width, size / image.height)
  const drawWidth = Math.max(1, Math.round(image.width * scale))
  const drawHeight = Math.max(1, Math.round(image.height * scale))
  const offsetX = Math.floor((size - drawWidth) / 2)
  const offsetY = Math.floor((size - drawHeight) / 2)
  const sample = (x, y, channel) => {
    const sx = Math.min(image.width - 1, Math.max(0, Math.floor((x + 0.5) * image.width / drawWidth - 0.5)))
    const sy = Math.min(image.height - 1, Math.max(0, Math.floor((y + 0.5) * image.height / drawHeight - 0.5)))
    const index = (sy * image.width + sx) * 4
    const alpha = image.data[index + 3] / 255
    return Math.round(image.data[index + channel] * alpha + 255 * (1 - alpha))
  }
  for (let y = 0; y < drawHeight; y += 1) {
    for (let x = 0; x < drawWidth; x += 1) {
      const target = ((offsetY + y) * size + offsetX + x) * 4
      out[target] = sample(x, y, 0)
      out[target + 1] = sample(x, y, 1)
      out[target + 2] = sample(x, y, 2)
      out[target + 3] = 255
    }
  }
  return out
}

function encodeDibFrame(rgba, size) {
  const pixelBytes = size * size * 4
  const maskRow = Math.ceil(size / 32) * 4
  const maskBytes = maskRow * size
  const out = Buffer.alloc(40 + pixelBytes + maskBytes)
  out.writeUInt32LE(40, 0)
  out.writeInt32LE(size, 4)
  out.writeInt32LE(size * 2, 8)
  out.writeUInt16LE(1, 12)
  out.writeUInt16LE(32, 14)
  out.writeUInt32LE(0, 16)
  out.writeUInt32LE(pixelBytes, 20)
  let offset = 40
  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = 0; x < size; x += 1) {
      const source = (y * size + x) * 4
      out[offset] = rgba[source + 2]
      out[offset + 1] = rgba[source + 1]
      out[offset + 2] = rgba[source]
      out[offset + 3] = rgba[source + 3]
      offset += 4
    }
  }
  return out
}

export function buildIco(frames) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(frames.length, 4)
  let offset = 6 + frames.length * 16
  const entries = []
  for (const frame of frames) {
    const entry = Buffer.alloc(16)
    entry[0] = frame.size >= 256 ? 0 : frame.size
    entry[1] = frame.size >= 256 ? 0 : frame.size
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    entry.writeUInt32LE(frame.bytes.length, 8)
    entry.writeUInt32LE(offset, 12)
    entries.push(entry)
    offset += frame.bytes.length
  }
  return Buffer.concat([header, ...entries, ...frames.map((frame) => frame.bytes)])
}

export function parseIco(bytes) {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
  if (buffer.length < 6 || buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) throw new Error('invalid ICO')
  const count = buffer.readUInt16LE(4)
  const frames = []
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + i * 16
    if (entry + 16 > buffer.length) throw new Error('truncated ICO')
    const width = buffer[entry] || 256
    const height = buffer[entry + 1] || 256
    const length = buffer.readUInt32LE(entry + 8)
    const offset = buffer.readUInt32LE(entry + 12)
    if (offset + length > buffer.length) throw new Error('truncated ICO data')
    frames.push({ width, height, bytes: buffer.subarray(offset, offset + length) })
  }
  return frames
}

/** Build staged Windows/Linux PNG and ICO resources from a PNG brand Logo. */
export async function buildPngIconAssets({ logoBytes, dataDir } = {}) {
  const checked = validateImageBytes(logoBytes, 'logo')
  if (!checked.ok || checked.meta.format !== 'png') return { ok: false, code: 'DESKTOP_ICON_LOGO_INVALID' }
  let image
  try {
    image = decodePng(logoBytes)
  } catch {
    return { ok: false, code: 'DESKTOP_ICON_LOGO_INVALID' }
  }
  const paths = resolveDesktopIconPaths(dataDir)
  try {
    await rm(paths.stageDir, { recursive: true, force: true })
    await mkdir(paths.stageDir, { recursive: true, mode: 0o700 })
    const frames = ICON_SIZES.map((size) => {
      const rgba = fitSquare(image, size)
      return { size, bytes: size >= 256 ? encodePngImage(size, size, rgba) : encodeDibFrame(rgba, size) }
    })
    const png = encodePngImage(256, 256, fitSquare(image, 256))
    await writeFile(paths.stagePng, png, { mode: 0o600 })
    await writeFile(paths.stageIco, buildIco(frames), { mode: 0o600 })
    return { ok: true }
  } catch {
    await rm(paths.stageDir, { recursive: true, force: true }).catch(() => {})
    return { ok: false, code: 'DESKTOP_ICON_BUILD_FAILED' }
  }
}
