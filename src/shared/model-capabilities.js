/** Shared model capability inference for the OpenAI-compatible adapter. */

const DEEPSEEK_VISION_MODELS = new Set([
  'deepseek-flash',
  'deepseek-v4-flash-vision-exp',
])

/** Whether a provider/model route targets DeepSeek's official API family. */
export function isDeepSeekModel(snapshot, model) {
  const provider = String(snapshot?.provider || '').toLowerCase()
  const baseUrl = String(snapshot?.baseUrl || '').toLowerCase()
  const id = String(model || '').trim().toLowerCase()
  return provider.includes('deepseek') || baseUrl.includes('deepseek') || id.startsWith('deepseek-')
}

/**
 * Accepted request modalities advertised to DSH for one configured model.
 * Official `deepseek-flash` is multimodal; `deepseek-v4-pro` and unknown
 * OpenAI-compatible models stay text-only instead of claiming unsupported
 * image input.
 */
export function inputModalitiesFor(snapshot, model) {
  if (isDeepSeekModel(snapshot, model)) {
    const id = String(model || '').trim().toLowerCase()
    if (DEEPSEEK_VISION_MODELS.has(id) || id.includes('vision')) return ['text', 'image']
  }
  return ['text']
}
