import { createDefaultManualConfig } from '../../src/shared/config-model.js'

export const SERVICE_URL = 'https://custom.example.com/custom/bootstrap'
export const TRUSTED_ORIGIN = 'https://auth.partner.example'

export function baseBootstrap(overrides = {}) {
  const base = {
    contractVersion: '1.0',
    revision: 12,
    locales: { default: 'zh-CN', supported: ['zh-CN', 'zh-TW', 'en'] },
    branding: {
      name: { default: '星桥智能助手', translations: { en: 'Xingqiao Assistant' } },
      pageTitle: { default: '星桥' },
      heroHeadline: { default: '欢迎使用星桥', translations: { en: 'Welcome to Xingqiao' } },
      logo: { light: '/assets/logo-light.png', dark: '/assets/logo-dark.png' },
      favicon: { light: '/assets/favicon.png' },
    },
    ui: { accountEntry: 'custom' },
    sync: { intervalSeconds: 300 },
    auth: {
      clientId: 'dsh-customizer-public',
      scopes: ['customizer:sync'],
      authorizationUrl: 'https://custom.example.com/custom/oauth/authorize',
      tokenUrl: 'https://custom.example.com/custom/oauth/token',
      revocationUrl: 'https://custom.example.com/custom/oauth/revoke',
      sessionRevokeUrl: 'https://custom.example.com/custom/session/revoke',
    },
    api: { entitlementsUrl: 'https://custom.example.com/custom/entitlements' },
  }
  return { ...base, ...overrides }
}

export function manualWithBrand(brand = '星桥') {
  const manual = createDefaultManualConfig()
  manual.branding.name = { default: brand }
  return manual
}

export function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}
