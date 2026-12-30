# DSH Customizer · dsh-customizer

**Ein visuelles Konfigurationszentrum für DeepSeek Harness: Versehen Sie DSH mit einem System-Namen, Logo, Konto-Einstieg und optionalen Login-/Synchronisierungs-Endpunkten. Unterstützt werden serverseitig verwaltete Konfiguration, lokale manuelle Einrichtung, verwaltete lokale Bilder und ein öffentliches Integrationsdokument, das Server-Agenten direkt lesen können.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · **Deutsch** · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.5 · DSH `^0.4.0-rc.1` · MIT

## Vorschau

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Welches Problem es löst

Wenn ein Unternehmen DSH bereitstellt, werden Branding, Login-Einstieg und Synchronisierungs-Endpunkte in der Regel vom System-Server verwaltet, statt von jedem Mitarbeiter auf jedem Gerät eingetragen zu werden. DSH Customizer ergänzt ein Konfigurationszentrum unter **Plugins → DSH Customizer → Einstellungen**. Ein Bereitstellungsadministrator kann eine Server-Bootstrap-URL eingeben und die Konfiguration in der Vorschau prüfen oder – wenn kein Server vorhanden ist – Marke und Oberfläche manuell konfigurieren. Die beiden Quellen schließen sich gegenseitig aus und werden niemals zusammengeführt.

## Funktionen

- **Serverseitig verwaltete Konfiguration**: Geben Sie die vollständige Bootstrap-URL ein; das Plugin ruft eine Antwort des Vertrags 1.x ab, validiert sie, zeigt eine Vorschau an und speichert erst nach Bestätigung. Bei Fehlern wird der Grund angezeigt; ein stillschweigender Rückfall auf die manuelle Einrichtung findet nie statt.
- **Manuelle Einrichtung**: Markenname, Seitentitel, neue Sitzungsüberschrift, Logo/Favicon, Kontoschnittstellenmodus (natives DSH-Konto oder benutzerdefiniertes Systemkonto; die Auswahl des benutzerdefinierten Systemkontos erfordert vollständige, gültige Anmelde- und Synchronisierungseinstellungen), Synchronisierungsintervall und optionale OAuth-/Entitlements-Endpunkte. Anmeldeeinstellungen dürfen leer bleiben, wenn nur Marke und Oberfläche angewendet werden.
- **Verwaltete lokale Bilder**: PNG/JPEG/WebP-Logos und PNG/ICO/statische SVG-Favicons. Der Host prüft Format, Abmessungen und Größe, speichert den Inhalt inhaltsadressiert im Datenverzeichnis des Plugins und speichert in der Konfiguration nur eine `asset:<id>`-Referenz – niemals den ursprünglichen lokalen Pfad.
- **Kompatibilitätsmodus für Desktop-App-Symbole (macOS / Windows / Linux AppImage)**: Die Einstellungsseite erhält den Bereich **Desktop-App-Symbol**, mit dem das aktive Marken-Logo (quadratisch, empfohlen ≥512 px; unter Windows/Linux PNG erforderlich) nach dem vollständigen Beenden von DSH auf das Symbol der lokalen Desktop-App angewendet wird. Unterstützt das Abbrechen einer ausstehenden Änderung, Rollback bei Fehlern, **Standardsymbol wiederherstellen** sowie ein Offline-Wiederherstellungsskript, wenn die Einstellungsseite nicht geöffnet werden kann; macOS wechselt vorübergehend auf eine Ad-hoc-Signatur, Windows ändert die Symbolressourcen des installierten Programms und entfernt das Authenticode-Zertifikat aus der gepatchten Kopie, Linux ändert nur den Starter-Eintrag und das Symbol des aktuellen Benutzers. Windows/Linux wurden noch nicht auf echten Rechnern durchgängig geprüft – vor dem Produktiveinsatz testen; ein DSH-Update kann das erneute Anwenden nötig machen. Siehe [docs/desktop-icon-compat.md](../desktop-icon-compat.md) und [Upstream-Erweiterungsvorschlag](../upstream-desktop-app-icon-rfc.md).
- **Öffentliche URL des Integrationsdokuments**: Der Abschnitt „Server-Integrationsdokumentation“ zeigt eine öffentlich veröffentlichte Dokument-URL mit **Doku-URL kopieren** und **Doku öffnen**. Ein Server-Agent kann diese URL lesen, um zur Integrationsanleitung, zum vollständigen Vertrag und zu OpenAPI zu gelangen; die Seite kopiert nicht mehr den vollständigen Prompt oder relative Plugin-Installationspfade.
- **Design und Bewegung**: Die Seite verwendet die DSH-Theme-Tokens `--dsw-alias-*` und folgt den hellen und dunklen Designs von DSH. Reiter haben einen klaren Auswahlzustand mit einer Schiebe-/Überblendtransition, die die Systemeinstellung für reduzierte Bewegung respektiert.
- **19 UI-Sprachen**: Folgt der aktiven DSH-Locale: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; Arabisch verwendet ein RTL-Layout.
- **Projekt unterstützen**: Ein Eintrag in der Fußzeile klappt Version, Projekt-Homepage, npm-Paket, QQ-Gruppe und Spenden-QR-Codes auf.
- **Sichere Speicherung**: Die Konfiguration wird ausschließlich über die DSH `configEditor` gespeichert. Die API-Routen des Hosts sind nur über Loopback erreichbar und prüfen die Herkunft der Anfrage.

## Installation

Nach der Veröffentlichung können Sie im DSH-Plugin-Marktplatz nach `DSH Customizer` oder `@laraveladmin/dsh-customizer` suchen. Sie können auch die `market/index.json` dieses Repositorys als benutzerdefinierte Indexquelle hinzufügen und dort suchen.

Bitten Sie einen Agenten um die Installation:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Für einen lokalen Checkout während der Entwicklung wählen Sie dieses Verzeichnis unter **Plugins → Plugin hinzufügen** aus oder rufen Sie bei `plugin_manager` die Aktion `install_bundle` mit dem absoluten Verzeichnispfad auf. Öffnen Sie danach **Plugins → DSH Customizer → Einstellungen**. Bearbeiten Sie die `package.json` oder `cordis.patch.yml` des Profils niemals von Hand.

## Verwendung

1. Fügen Sie unter **Serverkonfiguration** die vollständige Bootstrap-URL Ihres System-Servers ein, klicken Sie auf **Konfiguration prüfen und laden**, sehen Sie sich die Vorschau an und klicken Sie dann auf **Konfiguration übernehmen**.
2. Ohne Server wechseln Sie zu **Manuelle Einrichtung**, geben einen Markennamen ein und speichern. Ergänzen Sie Logo, Favicon, Konto-Einstieg, Synchronisierungsintervall und vollständige Login-/Synchronisierungs-Endpunkte nach Bedarf.
3. Um die Marke auf das Symbol der lokalen Desktop-App anzuwenden, klicken Sie im Bereich **Desktop-App-Symbol** auf **Als Desktop-Symbol anwenden** und beenden Sie DSH anschließend vollständig, bevor Sie es erneut öffnen. Sie können vor dem Beenden abbrechen und jederzeit das Standardsymbol wiederherstellen.
4. Kopieren Sie unter **Server-Integrationsdokumentation** die öffentliche Dokument-URL und senden Sie sie an Ihren Server-Agenten. Das Dokument verlinkt auf den vollständigen Vertrag und OpenAPI.
5. Um die Konfiguration zu entfernen, verwenden Sie **Konfiguration entfernen** im Bereich der aktiven Konfiguration und bestätigen Sie. Das Entfernen löscht Plugin-Cache, verwaltete Bilder und späteren Plugin-Zustand, ohne native DSH-Konten zu beeinflussen.

## Serverintegration

Öffentliche Integrationsanleitung (verfügbar nach Veröffentlichung von `@laraveladmin/dsh-customizer@0.2.5`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.5/lib/SERVER_AGENT_GUIDE.md`

Die Anleitung enthält versionsgebundene öffentliche Links zum vollständigen Vertrag und zu OpenAPI. Serverimplementierungen dürfen sich nicht auf lokale Pfade im Plugin-Installationsverzeichnis verlassen; der öffentliche Vertrag und OpenAPI sind die einzige maßgebliche Quelle.

## Aktueller Umfang

Siehe `CHANGELOG.md` im Repository-Stamm für die neuesten implementierten Funktionen, Kompatibilitätshinweise und den Verifikationsstatus. Kontooberflächen werden über einen einzigen Kontomodus statt über einen unabhängigen Kontoeinstellungs-Schalter gewählt.

## Entwicklung

```bash
pnpm install
pnpm run build       # erstellt lib/client.js und die öffentliche Anleitung lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # handgeschriebene Codedateien dürfen höchstens 800 Zeilen lang sein
pnpm test            # Node-Testrunner
pnpm run verify      # Build + Zeilenprüfung + Tests
pnpm run index       # erstellt market/index.json
pnpm run docs:check  # prüft die öffentlichen Dokumentations-URLs nach der Veröffentlichung
```

Die Projektregeln stehen in [AGENTS.md](../../AGENTS.md), Architektur und Meilensteine in [docs/code-structure.md](../code-structure.md) und die Release-Schritte in [docs/RELEASE.md](../RELEASE.md). Der vollständige Serververtrag steht in [docs/server-api-contract.md](../server-api-contract.md) und [docs/server-api-openapi.yaml](../server-api-openapi.yaml); die Quelle der Anleitung ist [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Projekt unterstützen

Wenn Ihnen DSH Customizer hilft, können Sie dem Autor einen Kaffee spendieren. Unterstützung ist völlig freiwillig und hat keinen Einfluss auf die Open-Source-Lizenz, Funktionen oder Updates.

- QQ-Gruppe: **391528810**
- [Alipay-QR-Code](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [WeChat-Pay-QR-Code](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Eintrag im Plugin: **Projekt unterstützen** unten auf der Konfigurationsseite

## Lizenz

MIT © 2026 zhangshiping
