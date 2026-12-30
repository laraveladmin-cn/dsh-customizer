/** Pure image helpers shared by request mapping, target selection and pricing. */

const MAX_IMAGE_SIDE = 4096
const MAX_IMAGE_BYTES = 32 * 1024 * 1024
const TARGET_IMAGE_BYTES = 2 * 1024 * 1024
const PATCH_SIZE = 14
const DOWNSAMPLE_RATIO = 3
const MAX_IMAGE_TOKENS = 1024
const MIN_IMAGE_PIXELS = 544 * 544

function positiveInteger(value, fallback = 1) {
  const number = Number(value)
  return Number.isFinite(number) && number >= 1 ? Math.trunc(number) : fallback
}

function imageIdentity(ref) {
  const id = typeof ref?.attachmentId === 'string' ? ref.attachmentId : ''
  return typeof ref?.name === 'string' && ref.name.length > 0
    ? `${JSON.stringify(ref.name)} (${id})`
    : id
}

/** Deterministic placeholder used when DSH projected an image for a text model. */
export function textOnlyImageText(ref) {
  const digest = String(ref?.attachmentId || '').slice('sha256:'.length, 'sha256:'.length + 8)
  return `[image omitted because this model accepts text only; attachment sha256:${digest}]`
}

/** Deterministic placeholder for an image DSH already marked as offloaded. */
export function offloadedImageText(ref) {
  return `[image omitted to fit request image limits; ${imageIdentity(ref)}. No local normalized image path is available; ask the user to attach it again if needed.]`
}

/**
 * Provider request-image target for one durable attachment. DeepSeek accepts
 * up to 32 MiB per image and caps a request side at 4096 px; the deterministic
 * request encoder prefers at most 2 MiB while preserving aspect ratio.
 */
export function imageRequestTargetFor(image) {
  const width = positiveInteger(image?.width)
  const height = positiveInteger(image?.height)
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height))
  return {
    width: Math.max(1, Math.min(MAX_IMAGE_SIDE, Math.round(width * scale))),
    height: Math.max(1, Math.min(MAX_IMAGE_SIDE, Math.round(height * scale))),
    maxImageBytes: MAX_IMAGE_BYTES,
    imageTargetBytes: TARGET_IMAGE_BYTES,
  }
}

function gridTokens(width, height) {
  const gridWidth = Math.ceil(Math.ceil(Math.max(1, width) / PATCH_SIZE) / DOWNSAMPLE_RATIO)
  const gridHeight = Math.ceil(Math.ceil(Math.max(1, height) / PATCH_SIZE) / DOWNSAMPLE_RATIO)
  return gridHeight * (gridWidth + 1) + 2
}

/**
 * Approximate DeepSeek's published patch-grid vision token price. DSH uses
 * this only for token accounting and tool-result spill decisions; provider
 * usage remains authoritative.
 */
export function estimateVisionTokens(width, height) {
  let safeWidth = positiveInteger(width)
  let safeHeight = positiveInteger(height)
  const pixels = safeWidth * safeHeight
  if (pixels < MIN_IMAGE_PIXELS && pixels > 0) {
    const scale = Math.sqrt(MIN_IMAGE_PIXELS / pixels)
    safeWidth = Math.max(1, Math.trunc(safeWidth * scale))
    safeHeight = Math.max(1, Math.trunc(safeHeight * scale))
  }
  let tokens = gridTokens(safeWidth, safeHeight)
  for (let attempt = 0; attempt < 8 && tokens > MAX_IMAGE_TOKENS; attempt += 1) {
    const scale = Math.sqrt(MAX_IMAGE_TOKENS / tokens)
    safeWidth = Math.max(1, Math.trunc(safeWidth * scale))
    safeHeight = Math.max(1, Math.trunc(safeHeight * scale))
    tokens = gridTokens(safeWidth, safeHeight)
  }
  return Math.max(1, Math.min(MAX_IMAGE_TOKENS, tokens))
}
