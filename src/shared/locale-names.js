/** Human-readable native language names shared by the UI and tests. */

const LOCALE_LABELS = {
  zh: '简体中文',
  'zh-hans': '简体中文',
  'zh-cn': '简体中文',
  'zh-sg': '简体中文',
  'zh-hant': '繁體中文',
  'zh-tw': '繁體中文',
  'zh-hk': '繁體中文',
  'zh-mo': '繁體中文',
  en: 'English',
  ar: 'العربية',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  hi: 'हिन्दी',
  id: 'Bahasa Indonesia',
  it: 'Italiano',
  ja: '日本語',
  ko: '한국어',
  nl: 'Nederlands',
  pl: 'Polski',
  pt: 'Português',
  ru: 'Русский',
  th: 'ไทย',
  tr: 'Türkçe',
  vi: 'Tiếng Việt',
}

/** Resolve a BCP 47 tag to its native-language display name, falling back to the raw tag. */
export function localeDisplayName(tag) {
  const raw = String(tag ?? '').trim().replace(/_/g, '-')
  if (!raw) return ''
  const lower = raw.toLowerCase()
  if (LOCALE_LABELS[lower]) return LOCALE_LABELS[lower]
  const base = lower.split('-')[0]
  if (base === 'zh') return /hant|tw|hk|mo/.test(lower) ? LOCALE_LABELS['zh-hant'] : LOCALE_LABELS.zh
  return LOCALE_LABELS[base] || raw
}

function intlLocale(locale) {
  const raw = String(locale ?? '').trim().replace(/_/g, '-')
  const lower = raw.toLowerCase()
  if (lower === 'zh' || lower === 'zh-cn' || lower === 'zh-hans') return 'zh-CN'
  if (lower === 'zh-tw' || lower === 'zh-hant' || lower === 'zh-hk') return 'zh-TW'
  return raw
}

/** Resolve the current UI locale's translated name for a language tag. */
export function localeLocalizedName(tag, locale) {
  const target = String(tag ?? '').trim().replace(/_/g, '-')
  if (!target || !locale) return ''
  try {
    const display = new Intl.DisplayNames([intlLocale(locale), 'en'], {
      type: 'language',
      fallback: 'none',
    })
    const value = display.of(target)
    return typeof value === 'string' ? value.trim() : ''
  } catch {
    return ''
  }
}

/**
 * Native autonym plus the translated name in the current UI language. The
 * translated suffix is omitted when it adds nothing (same language family or
 * identical label), e.g. 中文界面: English(英语), 简体中文, 繁體中文.
 */
export function localeDisplayNameParts(tag, locale) {
  const native = localeDisplayName(tag)
  const localized = localeLocalizedName(tag, locale)
  if (!native || !localized) return { native, localized: '' }
  const base = String(tag ?? '').trim().toLowerCase().split(/[-_]/)[0]
  const activeBase = String(locale ?? '').trim().toLowerCase().split(/[-_]/)[0]
  if (base === activeBase || localized.toLowerCase() === native.toLowerCase()) {
    return { native, localized: '' }
  }
  return { native, localized }
}
