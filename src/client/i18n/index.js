import { ar } from './ar.js'
import { de } from './de.js'
import { en } from './en.js'
import { es } from './es.js'
import { fr } from './fr.js'
import { hi } from './hi.js'
import { id } from './id.js'
import { it } from './it.js'
import { ja } from './ja.js'
import { ko } from './ko.js'
import { nl } from './nl.js'
import { pl } from './pl.js'
import { pt } from './pt.js'
import { ru } from './ru.js'
import { th } from './th.js'
import { tr } from './tr.js'
import { vi } from './vi.js'
import { zh } from './zh.js'
import { zhHant } from './zhHant.js'

export { SUPPORTED_LOCALES as supportedLocales } from '../../shared/constants.js'

/** Display labels, fallbacks and DSH-native flags for DSH's shared language menu. */
export const localeDefinitions = [
  { id: 'zh', label: '简体中文', fallback: null, builtin: true },
  { id: 'zh-Hant', label: '繁體中文', fallback: 'zh', builtin: false },
  { id: 'en', label: 'English', fallback: null, builtin: true },
  { id: 'ar', label: 'العربية', fallback: 'en', builtin: false },
  { id: 'de', label: 'Deutsch', fallback: 'en', builtin: true },
  { id: 'es', label: 'Español', fallback: 'en', builtin: true },
  { id: 'fr', label: 'Français', fallback: 'en', builtin: true },
  { id: 'hi', label: 'हिन्दी', fallback: 'en', builtin: false },
  { id: 'id', label: 'Bahasa Indonesia', fallback: 'en', builtin: false },
  { id: 'it', label: 'Italiano', fallback: 'en', builtin: false },
  { id: 'ja', label: '日本語', fallback: 'en', builtin: true },
  { id: 'ko', label: '한국어', fallback: 'en', builtin: false },
  { id: 'nl', label: 'Nederlands', fallback: 'en', builtin: false },
  { id: 'pl', label: 'Polski', fallback: 'en', builtin: false },
  { id: 'pt', label: 'Português', fallback: null, builtin: true },
  { id: 'ru', label: 'Русский', fallback: 'en', builtin: true },
  { id: 'th', label: 'ไทย', fallback: 'en', builtin: false },
  { id: 'tr', label: 'Türkçe', fallback: 'en', builtin: false },
  { id: 'vi', label: 'Tiếng Việt', fallback: 'en', builtin: false },
]

export const localeDicts = {
  zh,
  'zh-Hant': zhHant,
  en,
  ar,
  de,
  es,
  fr,
  hi,
  id,
  it,
  ja,
  ko,
  nl,
  pl,
  pt,
  ru,
  th,
  tr,
  vi,
  // Compatibility alias for hosts that still expose the older region tag.
  'zh-TW': zhHant,
}
