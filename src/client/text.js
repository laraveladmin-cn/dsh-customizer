/** Client-side error-code translation helpers. Host returns stable codes, never copy. */

export function translateCode(t, code, params = {}) {
  if (!code) return ''
  const text = t(code, params)
  return text === code ? code : text
}

export function apiErrorText(t, error) {
  if (!error) return ''
  const code = error.code || 'API_UNAVAILABLE'
  const params = {
    ...(error.params || {}),
    ...(error.field ? { field: error.params?.field || error.field } : {}),
  }
  return translateCode(t, code, params)
}

export function formatDate(value, activeLocale) {
  if (!value) return ''
  const tag = activeLocale === 'zh' ? 'zh-CN' : activeLocale === 'zh-TW' ? 'zh-TW' : activeLocale === 'en' ? 'en-US' : activeLocale
  try {
    return new Intl.DateTimeFormat(tag, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value))
  } catch {
    return new Date(value).toLocaleString()
  }
}
