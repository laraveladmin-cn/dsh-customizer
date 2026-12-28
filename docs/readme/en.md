# DSH Customizer · dsh-customizer

**A visual configuration center for DeepSeek Harness: brand DSH with a CRM name, logo, account entry, and optional login/sync endpoints. It supports server-managed configuration, local manual setup, managed local images, and a public integration document that server agents can read directly.**

<!--LANG_SWITCH-->
[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · **English** · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.2 · DSH `^0.4.0-rc.1` · MIT

## What it solves

When an organization deploys DSH, branding, the login entry, and sync endpoints are usually managed by the CRM server rather than entered by every employee on every machine. DSH Customizer adds a configuration center under **Plugins → DSH Customizer → Settings**. A deployment administrator can enter a server bootstrap URL and preview its configuration, or configure the brand and interface manually when no server exists. The two sources are mutually exclusive and are never merged.

## Features

- **Server-managed configuration**: enter the full bootstrap URL; the plugin fetches and validates a contract 1.x response, shows a preview, and saves only after confirmation. Failures show the reason and never fall back silently to manual setup.
- **Manual setup**: brand name, page title, new-session headline, logo/favicon, account entry in the lower-left corner, official account-settings visibility, sync interval, and optional OAuth/entitlements endpoints. Brand and interface settings can still be saved when the login and sync endpoints are incomplete.
- **DSH main-interface branding**: with an active configuration, DSH's public slots replace `sidebar.brand.mark`, `sidebar.brand.name`, and `conversation.hero.brand.mark` with the configured logo (or brand initial) and localized brand name. The logo follows the light/dark theme, the name follows the active UI locale, and removing the configuration or unloading the plugin restores DSH's official brand.
- **New-session headline**: manual setup or the server's `branding.heroHeadline` can replace the default “Into the Unknown” headline on a blank new session (`LocalizedText` supported). Leave it empty to keep DSH's default for the active language; the headline is re-resolved when the UI language changes. Only the new-session hero changes; existing session titles stay untouched.
- **Managed local images**: PNG/JPEG/WebP logos and PNG/ICO/static SVG favicons. The Host checks format, dimensions, and size, stores the content in the plugin data directory by content hash, and saves only an `asset:<id>` reference in configuration — never the original local path.
- **Public integration document URL**: the “Server integration docs” section displays one publicly released document URL with **Copy docs URL** and **Open docs**. A server agent can read that URL to reach the integration guide, full contract, and OpenAPI; the page no longer copies the full prompt or relative plugin-install paths.
- **Theme and motion**: the page uses DSH `--dsw-alias-*` theme tokens and follows DSH light/dark themes. The two configuration sources appear as option cards with short descriptions, a clear selected state, and a content fade transition that respects the system reduced-motion preference.
- **19 UI languages**: follows the active DSH locale: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; Arabic uses RTL layout. Languages not built into DSH are contributed to DSH's shared language menu by the plugin, without duplicating an id another language pack already owns.
- **Support the project**: clicking **Support the project** at the bottom opens an in-app dialog with version, project home, npm package, QQ group, and donation QR codes. Click a QR code to enlarge it inside the app.
- **Safe persistence**: configuration is saved only through DSH `configEditor`. Host API routes are loopback-only and check the request origin.

## Preview

Screenshots from a real DSH session with the demo brand “Xingqiao CRM” and a locally uploaded logo. The first image is the applied DSH main interface after saving: the sidebar brand mark and name, the new-session hero brand mark, and the custom hero headline all come from the plugin. The remaining images show English/dark themes, the plugin settings page, and the support dialog.

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Install

After release, search for `DSH Customizer` or `@laraveladmin/dsh-customizer` in the DSH plugin market. You can also add this repository's `market/index.json` as a custom index source and search there.

Ask an agent to install it:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

For a local checkout during development, choose this directory in **Plugins → Add plugin**, or call `plugin_manager` `install_bundle` with the absolute directory path. Then open **Plugins → DSH Customizer → Settings**. Never edit the profile's `package.json` or `cordis.patch.yml` by hand.

## Usage

1. In **Server configuration**, paste the full bootstrap URL from your CRM server, click **Verify and load configuration**, review the preview, then click **Apply configuration**.
2. Without a server, switch to **Manual setup**, enter a brand name, and save. Fill in the logo, favicon, account entry, sync interval, and complete login/sync endpoints as needed.
3. In **Server integration docs**, copy the public document URL and send it to your server agent. The document links to the complete contract and OpenAPI.
4. To remove configuration, use **Remove configuration** in the active-configuration section and confirm. Removal clears plugin cache, managed images, and later plugin state without affecting native DSH accounts.

## Server integration

Public integration guide (available after publishing `@laraveladmin/dsh-customizer@0.1.2`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.2/lib/SERVER_AGENT_GUIDE.md`

The guide contains version-pinned public links to the full contract and OpenAPI. Server implementations must not rely on local paths inside the plugin installation directory; the public contract and OpenAPI are the single source of truth.

## Current scope (0.1.x)

This release implements the configuration center, server bootstrap validation/preview, manual setup, managed local images, configuration removal, public docs URL, support entry, and the full multilingual interface. DSH main-interface branding is applied: the sidebar brand mark/name, the new-session hero mark, and the new-session headline follow the active configuration, and removing the configuration restores DSH's official brand and default headline. **Not yet implemented**: OAuth login and token storage, entitlements sync, model routing and default models, dynamic MCP mounting, skill delivery, page-title/favicon application, the lower-left custom account entry, and official account-settings visibility. Do not treat these planned capabilities as already available in this release.

## Development

```bash
pnpm install
pnpm run build       # build lib/client.js and the public guide lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # hand-written code files must stay <= 800 lines
pnpm test            # Node test runner
pnpm run verify      # build + line check + tests
pnpm run index       # build market/index.json
pnpm run docs:check  # verify public documentation URLs after publishing
```

Project rules are in [AGENTS.md](../../AGENTS.md), the architecture and milestones in [docs/code-structure.md](../code-structure.md), and release steps in [docs/RELEASE.md](../RELEASE.md). The full server contract lives in [docs/server-api-contract.md](../server-api-contract.md) and [docs/server-api-openapi.yaml](../server-api-openapi.yaml); the guide source is [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Support the project

If DSH Customizer helps you, you can buy the author a coffee. Support is completely voluntary and never affects the open-source license, features, or updates.

- QQ group: **391528810**
- [Alipay QR code](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat Pay QR code](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- In-plugin entry: **Support the project** at the bottom of the configuration page

## License

MIT © 2026 zhangshiping
