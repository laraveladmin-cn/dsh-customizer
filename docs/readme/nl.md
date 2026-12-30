# DSH Customizer · dsh-customizer

**Een visueel configuratiecentrum voor DeepSeek Harness: voorzie DSH van een aangepast systeem-merk met naam, logo, accountingang en optionele login-/synchronisatie-endpoints. Het ondersteunt door de server beheerde configuratie, lokale handmatige instellingen, beheerde lokale afbeeldingen en een openbaar integratiedocument dat serveragenten rechtstreeks kunnen lezen.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · **Nederlands** · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.5 · DSH `^0.4.0-rc.1` · MIT

## Voorbeeld

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Wat het oplost

Wanneer een organisatie DSH implementeert, worden branding, de login-ingang en synchronisatie-endpoints meestal beheerd door de aangepast systeem-server in plaats van op elke machine door elke medewerker te worden ingevuld. DSH Customizer voegt een configuratiecentrum toe onder **Plug-ins → DSH Customizer → Instellingen**. Een implementatiebeheerder kan een server-bootstrap-URL invoeren en de configuratie ervan bekijken, of het merk en de interface handmatig instellen als er geen server is. De twee bronnen sluiten elkaar uit en worden nooit samengevoegd.

## Functies

- **Door de server beheerde configuratie**: voer de volledige bootstrap-URL in; de plug-in haalt een contract-1.x-respons op, valideert deze, toont een voorbeeld en slaat pas op na bevestiging. Bij fouten wordt de reden getoond en wordt er nooit stil teruggevallen op handmatige instellingen.
- **Handmatige instelling**: merknaam, paginatitel, kop voor nieuwe sessie, logo/favicon, accountoppervlaktemodus (native DSH-account of aangepast systeemaccount; voor het aangepaste systeemaccount moeten de inlog- en synchronisatie-instellingen volledig en geldig zijn), synchronisatie-interval en optionele OAuth-/entitlements-endpoints. Inlogininstellingen mogen leeg blijven als alleen merk en interface worden toegepast.
- **Beheerde lokale afbeeldingen**: PNG/JPEG/WebP-logo's en PNG/ICO/statische SVG-favicons. De Host controleert formaat, afmetingen en grootte, slaat de inhoud op in de gegevensmap van de plug-in op basis van een inhoudshash en slaat in de configuratie alleen een `asset:<id>`-verwijzing op — nooit het oorspronkelijke lokale pad.
- **Compatibiliteitsmodus voor pictogrammen van desktop-apps (macOS / Windows / Linux AppImage)**: de instellingenpagina krijgt de sectie **Pictogram van desktop-app**, waarmee het actieve merklogo (vierkant, ≥512 px aanbevolen; PNG vereist op Windows/Linux) na het volledig afsluiten van DSH op het pictogram van de lokale desktop-app wordt toegepast. Ondersteunt het annuleren van een openstaande wijziging, terugdraaien bij een fout, **Standaardpictogram herstellen** en een offline herstelscript wanneer de instellingenpagina niet kan worden geopend; macOS schakelt tijdelijk over op ad-hocondertekening, Windows wijzigt de pictogramresources van het geïnstalleerde programma en verwijdert het Authenticode-certificaat uit de aangepaste kopie, en Linux wijzigt alleen de launchervermelding en het pictogram van de huidige gebruiker. Windows/Linux zijn nog niet end-to-end getest op echte machines, dus test ze vóór productiegebruik; een DSH-update kan opnieuw toepassen vereisen. Zie [docs/desktop-icon-compat.md](../desktop-icon-compat.md) en [upstream-uitbreidingsvoorstel](../upstream-desktop-app-icon-rfc.md).
- **Openbare URL van het integratiedocument**: de sectie “Documentatie voor serverintegratie” toont één openbaar gepubliceerde document-URL met **Documentatie-URL kopiëren** en **Documentatie openen**. Een serveragent kan die URL lezen om de integratiegids, het volledige contract en OpenAPI te bereiken; de pagina kopieert niet langer de volledige prompt of relatieve paden in de plug-ininstallatiemap.
- **Thema en beweging**: de pagina gebruikt DSH-thematokens `--dsw-alias-*` en volgt de lichte/donkere thema's van DSH. Tabbladen hebben een duidelijke geselecteerde status met een schuif-/fade-overgang die de systeemvoorkeur voor minder beweging respecteert.
- **19 UI-talen**: volgt de actieve DSH-locale: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; Arabisch gebruikt een RTL-lay-out.
- **Steun het project**: een footer-item toont versie, projecthomepage, npm-pakket, QQ-groep en donatie-QR-codes.
- **Veilig opslaan**: configuratie wordt alleen opgeslagen via DSH `configEditor`. Host-API-routes luisteren alleen op loopback en controleren de oorsprong van het verzoek.

## Installatie

Zoek na publicatie in de DSH-plug-inmarktplaats naar `DSH Customizer` of `@laraveladmin/dsh-customizer`. U kunt ook de `market/index.json` van deze repository als aangepaste indexbron toevoegen en daar zoeken.

Vraag een agent om de plug-in te installeren:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Voor een lokale checkout tijdens ontwikkeling kiest u deze map in **Plug-ins → Plug-in toevoegen**, of roept u `install_bundle` van `plugin_manager` aan met het absolute mappad. Open daarna **Plug-ins → DSH Customizer → Instellingen**. Bewerk nooit handmatig de `package.json` of `cordis.patch.yml` van het profiel.

## Gebruik

1. Plak in **Serverconfiguratie** de volledige bootstrap-URL van uw aangepast systeem-server, klik op **Verifiëren en laden**, bekijk het voorbeeld en klik op **Configuratie toepassen**.
2. Zonder server schakelt u over naar **Handmatige instelling**, voert u een merknaam in en slaat u op. Vul indien nodig het logo, de favicon, de accountingang, het synchronisatie-interval en volledige login-/synchronisatie-endpoints in.
3. Om het merk op het pictogram van de lokale desktop-app toe te passen, klikt u in de sectie **Pictogram van desktop-app** op **Toepassen als desktop-pictogram** en sluit u DSH daarna volledig af en opent u het opnieuw. U kunt vóór het afsluiten annuleren en altijd het standaardpictogram herstellen.
4. Kopieer in **Documentatie voor serverintegratie** de openbare document-URL en stuur deze naar uw serveragent. Het document verwijst naar het volledige contract en OpenAPI.
5. Gebruik **Configuratie verwijderen** in de sectie voor de actieve configuratie en bevestig om de configuratie te verwijderen. Verwijderen ruimt plug-incache, beheerde afbeeldingen en latere plug-instatus op en laat native DSH-accounts ongemoeid.

## Serverintegratie

Openbare integratiegids (beschikbaar na publicatie van `@laraveladmin/dsh-customizer@0.2.5`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.5/lib/SERVER_AGENT_GUIDE.md`

De gids bevat openbare links met vastgezette versie naar het volledige contract en OpenAPI. Serverimplementaties mogen niet vertrouwen op lokale paden in de plug-ininstallatiemap; het openbare contract en OpenAPI zijn de enige bron van waarheid.

## Huidige omvang

Zie `CHANGELOG.md` in de repositoryhoofdmap voor de laatst geïmplementeerde functies, compatibiliteitsnotities en verificatiestatus. Accountoppervlakken worden nu gekozen via één accountmodus in plaats van een afzonderlijke schakelaar voor accountinstellingen.

## Ontwikkeling

```bash
pnpm install
pnpm run build       # bouw lib/client.js en de openbare gids lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # met de hand geschreven codebestanden moeten <= 800 regels blijven
pnpm test            # Node-testrunner
pnpm run verify      # build + regellengtecontrole + tests
pnpm run index       # bouw market/index.json
pnpm run docs:check  # controleer openbare documentatie-URL's na publicatie
```

Projectregels staan in [AGENTS.md](../../AGENTS.md), architectuur en mijlpalen in [docs/code-structure.md](../code-structure.md), en release-stappen in [docs/RELEASE.md](../RELEASE.md). Het volledige servercontract staat in [docs/server-api-contract.md](../server-api-contract.md) en [docs/server-api-openapi.yaml](../server-api-openapi.yaml); de bron van de gids is [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Steun het project

Als DSH Customizer u helpt, kunt u de auteur trakteren op een koffie. Steun is volledig vrijwillig en heeft nooit invloed op de opensource-licentie, functies of updates.

- QQ-groep: **391528810**
- [Alipay-QR-code](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat Pay-QR-code](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Item in de plug-in: **Project steunen** onderaan de configuratiepagina

## Licentie

MIT © 2026 zhangshiping
