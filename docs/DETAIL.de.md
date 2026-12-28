# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · **Deutsch** · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

Passen Sie DeepSeek Harness mit CRM-Branding und Bereitstellungskonfiguration an: Verwalten Sie die serverseitig verwaltete oder die lokale manuelle Einrichtung auf der Einstellungsseite des Plugins und übergeben Sie die URL eines öffentlichen Integrationsdokuments direkt an einen Server-Agenten.

## Funktionen

- **Konfigurationszentrum**: Eine Seite wechselt zwischen **Serverkonfiguration** und **Manueller Einrichtung**, mit klarem Auswahlzustand, Schiebemarkierung und Überblendung des Inhalts.
- **Serverkonfiguration**: Geben Sie die vollständige Bootstrap-URL ein, validieren und überprüfen Sie sie in der Vorschau und wenden Sie sie dann an. Fehler werden über stabile lokalisierte Fehlercodes gemeldet.
- **Manuelle Einrichtung**: Markenname, Seitentitel, Logo/Favicon, Konto-Einstieg, Sichtbarkeit der offiziellen Konto-Einstellungen, Synchronisierungsintervall, Anmeldetext und OAuth-/Synchronisierungs-Endpunkte. Benutzernamen, Passwörter und Modell-/MCP-Tokens werden hier niemals eingegeben.
- **Lokale Bilder**: Der Host validiert PNG/JPEG/WebP-Logos und PNG/ICO/statische SVG-Favicons, speichert sie inhaltsadressiert im Datenverzeichnis des Plugins, und die Konfiguration enthält nur verwaltete Referenzen oder HTTPS-URLs.
- **Öffentliche Integrationsdokumentation**: eine öffentliche URL für „Server-Integrationsdokumentation“ mit Kopier- und Öffnen-Aktionen. Dieses Dokument verlinkt auf den vollständigen Vertrag und OpenAPI; die Seite kopiert weder den Prompt-Text noch lokale relative Pfade.
- **Design, Sprache und Bewegung**: Folgt dem Design und der Locale von DSH, unterstützt 19 Sprachen (einschließlich Arabisch mit RTL) und die Einstellung für reduzierte Bewegung.
- **Projekt unterstützen**: Ein Eintrag in der Fußzeile zeigt Version, Projekt-Homepage, npm-Paket, QQ-Gruppe und Spenden-QR-Codes.

## Zwei Konfigurationsquellen

- **Serverkonfiguration** gilt, wenn `serviceUrl` nicht leer ist. Das Plugin validiert Vertragsversion, Felder, URL-Herkünfte und die Endpunkt-Allowlist des Bootstraps und zeigt eine Zusammenfassung, bevor es die Konfiguration schreibt.
- **Manuelle Einrichtung** gilt, wenn `serviceUrl` leer ist. Marken- und Oberflächeneinstellungen können allein gespeichert werden; Login wird nur aktiviert, wenn alle Login- und Synchronisierungs-Endpunkte vorhanden sind.
- Die Quellen werden niemals zusammengeführt. Ein Wechsel der Quelle löscht den alten Cache, verwaltete Bilder oder den alten Sitzungszustand; das Speichern erfolgt über die DSH `configEditor`.

## Ressourcen für die Serverentwicklung

Der Abschnitt „Server-Integrationsdokumentation“ zeigt eine versionierte öffentliche Anleitungs-URL. Kopieren Sie sie in einen Server-Agenten; senden Sie keine Pfade innerhalb des Plugin-Installationsverzeichnisses. Die Anleitung verweist auf Vertrags- und OpenAPI-Dokumente derselben Release-Version.

## Sprache und Design

Unterstützte Locales: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Einige Locales sind in DSH integriert, die übrigen werden von DSH-Sprachpaketen bereitgestellt; das Plugin registriert jedes Wörterbuch. Es hat keinen eigenen Design- oder Sprachwähler.

## Aktueller Umfang (0.1.x)

Diese Version implementiert das Konfigurationszentrum, die Validierung und Vorschau des Server-Bootstraps, die manuelle Einrichtung, lokale Bilder, die öffentliche Dokument-URL, den Support-Eintrag und die 19-sprachige Oberfläche. **Noch nicht implementiert**: OAuth- + PKCE-Login und Anmeldedaten, Entitlements-Synchronisierung, Modell-Routing, MCP-Mounting, Skill-Auslieferung, die Anwendung der Sichtbarkeit der Konto-Oberfläche. Spätere Versionen werden dieselbe Konfiguration für diese Funktionen verwenden. Die Markenanzeige der DSH-Hauptoberfläche ist jetzt aktiv: Seitenleisten-Symbol und -Name sowie das Markenbild des neuen Sitzungsbildschirms folgen der aktiven Konfiguration; nach dem Entfernen wird das offizielle DSH-Branding wiederhergestellt.

## Daten und Berechtigungen

- Die Konfiguration befindet sich im aktuellen DSH-Profil und wird über `configEditor` geschrieben.
- Lokale Bilder und der Bootstrap-Cache befinden sich im Plugin-Datenverzeichnis und werden über authentifizierte Loopback-Routen mit Host-/Origin-Anfrageprüfung bereitgestellt.
- Diese Version fordert keine Mitarbeiter-Tokens oder Modell-/MCP-Anmeldedaten an und speichert sie nicht.

## Lizenz

MIT
