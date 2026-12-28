# DSH Customizer

Pas DeepSeek Harness aan met CRM-branding en implementatieconfiguratie: beheer door de server beheerde of lokaal handmatige instellingen vanaf de instellingenpagina van de plug-in en geef direct een openbare URL van het integratiedocument aan een serveragent.

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · **Nederlands** · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![DSH Customizer configuration page: server setup and active summary](images/market/config.en.webp)

| Manual setup with a local logo | Support dialog |
| --- | --- |
| ![Manual setup](images/market/manual.en.webp) | ![Support dialog](images/market/support.en.webp) |

![Dark theme](images/market/dark.en.webp)

## Functies

- **Configuratiecentrum**: één pagina wisselt tussen **Serverconfiguratie** en **Handmatige instelling**, met een duidelijke geselecteerde status, een schuifmarkering en een fade-overgang van de inhoud.
- **Serverconfiguratie**: voer de volledige bootstrap-URL in, valideer deze en bekijk het voorbeeld, en pas de configuratie daarna toe. Fouten gebruiken stabiele gelokaliseerde foutcodes.
- **Handmatige instelling**: merknaam, paginatitel, logo/favicon, accountingang, zichtbaarheid van officiële accountinstellingen, synchronisatie-interval, logintekst en OAuth-/synchronisatie-endpoints. Gebruikersnamen, wachtwoorden en model-/MCP-tokens worden hier nooit ingevoerd.
- **Lokale afbeeldingen**: de Host valideert PNG/JPEG/WebP-logo's en PNG/ICO/statische SVG-favicons, slaat ze op op basis van inhoudsadres in de gegevensmap van de plug-in en de configuratie bewaart alleen beheerde verwijzingen of HTTPS-URL's.
- **Openbare integratiedocumentatie**: één openbare URL “Documentatie voor serverintegratie” met kopiëren en openen. Dat document verwijst naar het volledige contract en OpenAPI; de pagina kopieert niet de prompttekst of lokale relatieve paden.
- **Thema, taal en beweging**: volgt DSH-thema en -locale, ondersteunt 19 talen (inclusief Arabisch RTL) en de voorkeur voor minder beweging.
- **Project steunen**: een footer-item toont versie, projecthomepage, npm-pakket, QQ-groep en donatie-QR-codes.

## Twee configuratiebronnen

- **Serverconfiguratie** is van toepassing wanneer `serviceUrl` niet leeg is. De plug-in valideert de versie van het bootstrap-contract, velden, URL-origins en de endpoint-allowlist en toont een samenvatting voordat de configuratie wordt geschreven.
- **Handmatige instelling** is van toepassing wanneer `serviceUrl` leeg is. Merk- en interface-instellingen kunnen afzonderlijk worden opgeslagen; login is alleen ingeschakeld wanneer alle login- en synchronisatie-endpoints aanwezig zijn.
- Bronnen worden nooit samengevoegd. Wisselen van bron wist oude cache, beheerde afbeeldingen of oude sessiestatus; opslaan verloopt via DSH `configEditor`.

## Bronnen voor serverontwikkeling

De sectie “Documentatie voor serverintegratie” toont een openbare URL van de gids met versieaanduiding. Kopieer deze voor uw serveragent; stuur geen paden binnen de plug-ininstallatiemap. De gids verwijst naar contract- en OpenAPI-documenten van dezelfde releaseversie.

## Taal en thema

Ondersteunde locales: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Sommige locales zijn ingebouwd in DSH en de rest wordt geleverd door DSH-taalpakketten; de plug-in registreert elk woordenboek. De plug-in heeft geen eigen thema- of taalkiezer.

## Huidige omvang (0.1.x)

Deze release implementeert het configuratiecentrum, validatie/voorbeeld van server-bootstrap, handmatige instelling, lokale afbeeldingen, openbare documentatie-URL, ondersteuningsitem en de interface in 19 talen. **Nog niet geïmplementeerd**: OAuth + PKCE-login en inloggegevens, entitlements-synchronisatie, modelroutering, MCP-koppeling, levering van skills, merkweergave en toepassing van de zichtbaarheid van de account-UI. Latere releases gebruiken dezelfde configuratie voor die mogelijkheden.

## Gegevens en machtigingen

- Configuratie staat in het huidige DSH-profiel en wordt geschreven via `configEditor`.
- Lokale afbeeldingen en de bootstrap-cache staan in de gegevensmap van de plug-in en worden geserveerd via geauthenticeerde loopback-routes met Host/Origin-aanvraagbeveiliging.
- Deze release vraagt geen medewerkerstokens of model-/MCP-inloggegevens op en slaat ze niet op.

## Licentie

MIT
