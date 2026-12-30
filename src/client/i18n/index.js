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
import { localeDisplayName } from '../../shared/locale-names.js'

export { SUPPORTED_LOCALES as supportedLocales } from '../../shared/constants.js'

/** Display labels, fallbacks and DSH-native flags for DSH's shared language menu. */
export const localeDefinitions = [
  { id: 'zh', label: localeDisplayName('zh'), fallback: null, builtin: true },
  { id: 'zh-Hant', label: localeDisplayName('zh-Hant'), fallback: 'zh', builtin: false },
  { id: 'en', label: localeDisplayName('en'), fallback: null, builtin: true },
  { id: 'ar', label: localeDisplayName('ar'), fallback: 'en', builtin: false },
  { id: 'de', label: localeDisplayName('de'), fallback: 'en', builtin: true },
  { id: 'es', label: localeDisplayName('es'), fallback: 'en', builtin: true },
  { id: 'fr', label: localeDisplayName('fr'), fallback: 'en', builtin: true },
  { id: 'hi', label: localeDisplayName('hi'), fallback: 'en', builtin: false },
  { id: 'id', label: localeDisplayName('id'), fallback: 'en', builtin: false },
  { id: 'it', label: localeDisplayName('it'), fallback: 'en', builtin: false },
  { id: 'ja', label: localeDisplayName('ja'), fallback: 'en', builtin: true },
  { id: 'ko', label: localeDisplayName('ko'), fallback: 'en', builtin: false },
  { id: 'nl', label: localeDisplayName('nl'), fallback: 'en', builtin: false },
  { id: 'pl', label: localeDisplayName('pl'), fallback: 'en', builtin: false },
  { id: 'pt', label: localeDisplayName('pt'), fallback: null, builtin: true },
  { id: 'ru', label: localeDisplayName('ru'), fallback: 'en', builtin: true },
  { id: 'th', label: localeDisplayName('th'), fallback: 'en', builtin: false },
  { id: 'tr', label: localeDisplayName('tr'), fallback: 'en', builtin: false },
  { id: 'vi', label: localeDisplayName('vi'), fallback: 'en', builtin: false },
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
