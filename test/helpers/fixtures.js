import { createDefaultManualConfig } from '../../src/shared/config-model.js'

export const SERVICE_URL = 'https://crm.example.com/custom/bootstrap'
export const TRUSTED_ORIGIN = 'https://auth.partner.example'

export function baseBootstrap(overrides = {}) {
  const base = {
    contractVersion: '1.0',
    revision: 12,
    locales: { default: 'zh-CN', supported: ['zh-CN', 'zh-TW', 'en'] },
    branding: {
      name: { default: '星桥 CRM 智能助手', translations: { en: 'Xingqiao CRM Assistant' } },
      pageTitle: { default: '星桥 CRM' },
      heroHeadline: { default: '欢迎使用星桥 CRM', translations: { en: 'Welcome to Xingqiao CRM' } },
      logo: { light: '/assets/logo-light.png', dark: '/assets/logo-dark.png' },
      favicon: { light: '/assets/favicon.png' },
    },
    ui: { accountEntry: 'custom', showDshAccountSettings: false },
    sync: { intervalSeconds: 300 },
    auth: {
      clientId: 'dsh-customizer-public',
      scopes: ['customizer:sync'],
      authorizationUrl: 'https://crm.example.com/custom/oauth/authorize',
      tokenUrl: 'https://crm.example.com/custom/oauth/token',
      revocationUrl: 'https://crm.example.com/custom/oauth/revoke',
      sessionRevokeUrl: 'https://crm.example.com/custom/session/revoke',
    },
    api: { entitlementsUrl: 'https://crm.example.com/custom/entitlements' },
  }
  return { ...base, ...overrides }
}

export function manualWithBrand(brand = '星桥 CRM') {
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
