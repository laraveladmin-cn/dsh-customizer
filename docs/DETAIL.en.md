# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · **English** · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![DSH Customizer configuration page: server setup and active summary](images/market/config.en.webp)

| Manual setup with a local logo | Support dialog |
| --- | --- |
| ![Manual setup](images/market/manual.en.webp) | ![Support dialog](images/market/support.en.webp) |

![Dark theme](images/market/dark.en.webp)

Customize DeepSeek Harness with CRM branding and deployment configuration: manage server-managed or local manual setup from the plugin settings page and hand a public integration-document URL directly to a server agent.

## Features

- **Configuration center**: two option cards with short descriptions switch the same page between **Server configuration** and **Manual setup**, with a clear selected state and a content fade transition.
- **Server configuration**: enter the full bootstrap URL, validate and preview it, then apply it. Failures use stable localized error codes.
- **Manual setup**: brand name, page title, logo/favicon, account entry, official account-settings visibility, sync interval, login copy, and OAuth/sync endpoints. Usernames, passwords, and model/MCP tokens are never entered here.
- **Local images**: the Host validates PNG/JPEG/WebP logos and PNG/ICO/static SVG favicons, stores them by content address in the plugin data directory, and configuration keeps only managed references or HTTPS URLs.
- **Public integration docs**: one public “Server integration docs” URL with copy and open actions. That document links to the full contract and OpenAPI; the page does not copy the prompt body or local relative paths.
- **Theme, language, and motion**: follows DSH theme and locale, supports 19 languages (including Arabic RTL) and the reduced-motion preference.
- **Support the project**: clicking the footer entry opens an in-app dialog with version, project home, npm package, QQ group, and donation QR codes; clicking a QR code enlarges it in the app.

## Two configuration sources

- **Server configuration** applies when `serviceUrl` is non-empty. The plugin validates the bootstrap contract version, fields, URL origins, and endpoint allowlist, and shows a summary before writing configuration.
- **Manual setup** applies when `serviceUrl` is empty. Brand and interface settings can be saved alone; login is enabled only when the login and sync endpoints are all present.
- Sources are never merged. Switching sources clears old cache, managed images, or old session state; saving goes through DSH `configEditor`.

## Server development resources

The “Server integration docs” section shows a versioned public guide URL. Copy it to a server agent; do not send paths inside the plugin install directory. The guide points to contract and OpenAPI documents from the same release version.

## Language and theme

Supported locales: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Some locales are built into DSH and the rest are supplied by DSH language packs; the plugin registers every dictionary. It has no theme or language selector of its own.

## Current scope (0.1.x)

This release implements the configuration center, server bootstrap validation/preview, manual setup, local images, public docs URL, support entry, and 19-language interface. **Not yet implemented**: OAuth + PKCE login and credentials, entitlements sync, model routing, MCP mounting, skill delivery, brand rendering, and account-UI visibility application. Later releases will consume the same configuration for those capabilities.

## Data and permissions

- Configuration lives in the current DSH profile and is written through `configEditor`.
- Local images and the bootstrap cache live in the plugin data directory and are served through authenticated loopback routes with Host/Origin request fencing.
- This release does not request or store employee tokens or model/MCP credentials.

## License

MIT
