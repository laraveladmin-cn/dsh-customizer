export const SYSTEM_SERVICE_URL = 'https://custom.example.com/custom/bootstrap'
export const SYSTEM_TRUSTED_ORIGINS = ['https://model.example.com', 'https://mcp.example.com']

export function baseEntitlements(overrides = {}) {
  const base = {
    revision: 1,
    user: { id: 'u_1001', displayName: '王小明', contact: 'wang@example.com' },
    model: {
      provider: 'customer-system',
      displayName: { default: '客户通模型', translations: { en: 'Customer model' } },
      protocol: 'openai-completions',
      baseUrl: 'https://model.example.com/v1',
      token: 'model-token-1',
      expiresAt: '2030-01-25T00:00:00Z',
      defaultModel: 'system-chat',
      models: [
        {
          id: 'system-chat',
          displayName: { default: '客户通对话', translations: { en: 'Customer chat' } },
          badge: { text: { default: '1214' }, tone: 'info' },
          contextWindow: 128000,
          maxTokens: 8192,
        },
        { id: 'system-fast' },
      ],
    },
    mcpServers: [
      {
        id: 'system-tools',
        displayName: { default: '系统工具' },
        url: 'https://mcp.example.com/customizer',
        token: 'mcp-token-1',
        expiresAt: '2030-01-25T00:00:00Z',
      },
    ],
    skills: [
      {
        name: 'customer-follow-up',
        version: '1.2.0',
        description: { default: '客户跟进摘要', translations: { en: 'Customer follow-up summary' } },
        content: '# 客户跟进\n\n输出摘要。',
        resources: [
          { path: 'references/checklist.md', mediaType: 'text/markdown', content: '# 清单\n' },
        ],
      },
    ],
    notices: [],
  }
  return { ...base, ...overrides }
}

export function modelSnapshot(extra = {}) {
  return {
    ...baseEntitlements().model,
    ...extra,
  }
}
