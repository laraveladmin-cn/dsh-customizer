/** Shared constants for the Host service, Client UI and tests. */

export const PACKAGE_NAME = '@laraveladmin/dsh-customizer'
export const PLUGIN_ROW_ID = 'dsh-customizer'
export const API_BASE = '/dsh-customizer'
export const ASSET_PATH = `${API_BASE}/assets`
export const ASSET_REF_PREFIX = 'asset:'
export const MAX_TEXT_LENGTH = 1000
export const MAX_BOOTSTRAP_BYTES = 64 * 1024
export const MAX_IMAGE_BYTES = 512 * 1024
export const MAX_IMAGE_DIMENSION = 2048
export const MAX_LOGO_ASPECT_RATIO = 4
export const DEFAULT_SYNC_INTERVAL = 300
export const MIN_SYNC_INTERVAL = 60
export const MAX_SYNC_INTERVAL = 86400
export const CONTRACT_MAJOR = 1
export const CONTRACT_VERSION = '1.0'
export const ACCOUNT_ENTRIES = ['custom', 'dsh']
export const DEFAULT_ACCOUNT_ENTRY = 'dsh'
export const IMAGE_SLOTS = ['light', 'dark']
export const MANUAL_IMAGE_FIELDS = [
  'branding.logo.light',
  'branding.logo.dark',
  'branding.favicon.light',
  'branding.favicon.dark'
]
export const AUTH_URL_FIELDS = [
  ['authorizationUrl', 'auth.authorizationUrl'],
  ['tokenUrl', 'auth.tokenUrl'],
  ['revocationUrl', 'auth.revocationUrl'],
  ['sessionRevokeUrl', 'auth.sessionRevokeUrl']
]
export const LOGIN_REQUIRED_FIELDS = [
  'clientId',
  'authorizationUrl',
  'tokenUrl',
  'revocationUrl',
  'sessionRevokeUrl',
  'entitlementsUrl'
]
export const LOGIN_FIELD_LABELS = {
  clientId: 'OAuth Client ID',
  authorizationUrl: 'authorizationUrl',
  tokenUrl: 'tokenUrl',
  revocationUrl: 'revocationUrl',
  sessionRevokeUrl: 'sessionRevokeUrl',
  entitlementsUrl: 'entitlementsUrl'
}
export const ASSET_REF_PATTERN = /^asset:([a-f0-9]{64})$/
export const ASSET_ID_PATTERN = /^[a-f0-9]{64}$/
export const BCP47_PATTERN = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/
export const BOOTSTRAP_CACHE_FILE = 'server-cache.json'
export const ASSETS_DIR_NAME = 'assets'
export const DATA_DIR_NAME = 'dsh-customizer'
export const CONFIG_CHANGED_EVENT = 'dsh-customizer:config-changed'
export const ACCOUNT_CHANGED_EVENT = 'dsh-customizer:account-changed'
export const SUPPORTED_LOCALES = [
  'zh',
  'zh-Hant',
  'en',
  'ar',
  'de',
  'es',
  'fr',
  'hi',
  'id',
  'it',
  'ja',
  'ko',
  'nl',
  'pl',
  'pt',
  'ru',
  'th',
  'tr',
  'vi',
]
