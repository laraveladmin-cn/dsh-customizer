# Changelog

## 0.1.2 — 2026-12-28

- Add GitHub Actions CI and a tag-driven release workflow with npm Trusted Publishing (OIDC), automatic GitHub Release creation, and an NPM_TOKEN fallback.
- Include the corrected awesome-dsh-plugin submission entry and the updated release manual in the published package.

## 0.1.1 — 2026-12-28

- Switch the default public documentation CDN and market icon host from `cdn.jsdelivr.net` to `fastly.jsdelivr.net`, and move version-pinned documentation links to `0.1.1`. This keeps the docs, contract, OpenAPI, market index and icon reachable on networks where `cdn.jsdelivr.net` is blocked.

## 0.1.0 — 2026-12-28

- Initial configuration-center release for DeepSeek Harness.
- Server bootstrap validation, preview, apply, cache, and manual branding configuration.
- Managed local Logo/Favicon upload with Host validation and content-addressed storage.
- One public server integration-document URL with copy/open actions; version-pinned contract and OpenAPI links.
- DSH theme tokens, animated configuration-mode switch, 19 UI languages, RTL layout, and support-project entry.
- Real plugin screenshots for the README, localized plugin detail pages, and market catalog (`screenshots.json` + `docs/images/market/`).
- Applied DSH main-interface branding through public slots: sidebar mark/name and new-session hero mark, light/dark logo variants, brand-initial fallback, locale-aware names, live refresh after save, and restoration of the official DSH brand on removal or unload.
- Configurable new-session hero headline (`branding.heroHeadline` / `conversation.hero.headline`): optional manual field, localized bootstrap text, live refresh, DSH-default restoration when cleared or removed, and UI labels in all 19 languages.
- DSH format-1 market index and npm release preparation.

Not included in 0.1.0: OAuth login, entitlements sync, model routing, MCP mounting, skill delivery, page-title/favicon application, the lower-left custom account entry, and official account-settings visibility application.
