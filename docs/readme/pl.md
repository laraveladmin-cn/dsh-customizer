# DSH Customizer · dsh-customizer

**Wizualne centrum konfiguracji dla DeepSeek Harness: dostosuj DSH za pomocą marki CRM, logo, wejścia do konta oraz opcjonalnych punktów końcowych logowania i synchronizacji. Obsługuje konfigurację zarządzaną przez serwer, lokalną konfigurację ręczną, zarządzane obrazy lokalne i publiczną dokumentację integracji, którą agenci serwerowi mogą czytać bezpośrednio.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · **Polski** · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## Podgląd

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Co rozwiązuje

Gdy organizacja wdraża DSH, marka, punkt wejścia logowania i punkty końcowe synchronizacji są zwykle zarządzane przez serwer CRM, a nie wprowadzane przez każdego pracownika na każdym komputerze. DSH Customizer dodaje centrum konfiguracji w **Wtyczki → DSH Customizer → Ustawienia**. Administrator wdrożenia może podać adres URL bootstrapu serwera i wyświetlić podgląd konfiguracji lub bez serwera skonfigurować markę i interfejs ręcznie. Te dwa źródła wykluczają się wzajemnie i nigdy nie są łączone.

## Funkcje

- **Konfiguracja zarządzana przez serwer**: podaj pełny adres URL bootstrapu; wtyczka pobiera i weryfikuje odpowiedź kontraktu 1.x, pokazuje podgląd i zapisuje dopiero po potwierdzeniu. Błędy pokazują przyczynę i nigdy nie przełączają po cichu na tryb ręczny.
- **Konfiguracja ręczna**: nazwa marki, tytuł strony, logo/favicon, wejście do konta w lewym dolnym rogu, widoczność oficjalnych ustawień konta, interwał synchronizacji oraz opcjonalne punkty końcowe OAuth/entitlements. Ustawienia marki i interfejsu można zapisać nawet wtedy, gdy punkty końcowe logowania i synchronizacji są niekompletne.
- **Zarządzane obrazy lokalne**: logotypy PNG/JPEG/WebP oraz favikony PNG/ICO/statyczny SVG. Host sprawdza format, wymiary i rozmiar, zapisuje zawartość w katalogu danych wtyczki według skrótu treści i zapisuje w konfiguracji wyłącznie odwołanie `asset:<id>` — nigdy oryginalną ścieżkę lokalną.
- **Publiczny adres dokumentacji integracji**: sekcja „Dokumentacja integracji serwera” pokazuje jeden publicznie udostępniony adres dokumentu z przyciskami **Kopiuj adres dokumentacji** i **Otwórz dokumentację**. Agent serwerowy może odczytać ten adres, aby przejść do przewodnika integracji, pełnego kontraktu i OpenAPI; strona nie kopiuje już pełnej treści podpowiedzi ani względnych ścieżek w katalogu instalacji wtyczki.
- **Motyw i animacje**: strona używa tokenów motywu DSH `--dsw-alias-*` i dostosowuje się do jasnego/ciemnego motywu DSH. Zakładki mają wyraźny stan wybrania z animacją suwaka/przenikania, która respektuje systemowe ustawienie ograniczenia ruchu.
- **19 języków interfejsu**: podąża za aktywnym językiem DSH: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; arabski używa układu RTL.
- **Wspieraj projekt**: stopka zawiera rozwijany wpis z wersją, stroną projektu, pakietem npm, grupą QQ i kodami QR do wpłat.
- **Bezpieczny zapis**: konfiguracja jest zapisywana wyłącznie przez DSH `configEditor`. Trasy API Host są dostępne tylko z pętli zwrotnej i sprawdzają pochodzenie żądania.

## Instalacja

Po wydaniu wyszukaj `DSH Customizer` lub `@laraveladmin/dsh-customizer` w rynku wtyczek DSH. Możesz też dodać `market/index.json` z tego repozytorium jako niestandardowe źródło indeksu i wyszukać tam.

Poproś agenta o instalację:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Dla lokalnego katalogu źródeł podczas rozwoju wybierz ten katalog w **Wtyczki → Dodaj wtyczkę** lub wywołaj `plugin_manager` `install_bundle` z bezwzględną ścieżką katalogu. Następnie otwórz **Wtyczki → DSH Customizer → Ustawienia**. Nigdy nie edytuj ręcznie plików `package.json` ani `cordis.patch.yml` profilu.

## Użycie

1. W **Konfiguracji serwera** wklej pełny adres bootstrapu z serwera CRM, kliknij **Zweryfikuj i wczytaj konfigurację**, przejrzyj podgląd, a następnie kliknij **Zastosuj konfigurację**.
2. Bez serwera przełącz na **Konfigurację ręczną**, wpisz nazwę marki i zapisz. W razie potrzeby uzupełnij logo, favicon, wejście do konta, interwał synchronizacji oraz kompletne punkty końcowe logowania i synchronizacji.
3. W **Dokumentacji integracji serwera** skopiuj publiczny adres dokumentu i wyślij go agentowi serwerowemu. Dokument zawiera linki do pełnego kontraktu i OpenAPI.
4. Aby usunąć konfigurację, użyj **Usuń konfigurację** w sekcji aktywnej konfiguracji i potwierdź. Usunięcie czyści pamięć podręczną wtyczki, zarządzane obrazy i późniejszy stan wtyczki, nie naruszając natywnych kont DSH.

## Integracja serwera

Publiczny przewodnik integracji (dostępny po opublikowaniu `@laraveladmin/dsh-customizer@0.1.1`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

Przewodnik zawiera linki publiczne do pełnego kontraktu i OpenAPI z przypiętą wersją. Implementacje serwerowe nie mogą polegać na lokalnych ścieżkach w katalogu instalacji wtyczki; publiczny kontrakt i OpenAPI są jedynym źródłem prawdy.

## Zakres bieżący (0.1.x)

To wydanie implementuje centrum konfiguracji, weryfikację i podgląd bootstrapu serwera, konfigurację ręczną, zarządzane obrazy lokalne, usuwanie konfiguracji, publiczny adres dokumentacji, wpis wsparcia i pełny wielojęzyczny interfejs. **Jeszcze nie zaimplementowano**: logowania OAuth i przechowywania tokenów, synchronizacji entitlements, routingu modeli i domyślnych modeli, dynamicznego montowania MCP, dostarczania umiejętności, sterowania widocznością interfejsu konta. Nie traktuj tych planowanych możliwości jako już dostępnych w tym wydaniu. Branding głównego interfejsu DSH jest teraz stosowany: logo i nazwa na pasku bocznym oraz znak ekranu nowej sesji podążają za aktywną konfiguracją; usunięcie konfiguracji przywraca oficjalną markę DSH.

## Rozwój

```bash
pnpm install
pnpm run build       # zbuduj lib/client.js i publiczny przewodnik lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # pliki kodu pisane ręcznie muszą mieć <= 800 linii
pnpm test            # runner testów Node
pnpm run verify      # budowa + sprawdzenie liczby linii + testy
pnpm run index       # zbuduj market/index.json
pnpm run docs:check  # sprawdź dostępność publicznych adresów dokumentacji po wydaniu
```

Zasady projektu znajdują się w [AGENTS.md](../../AGENTS.md), architektura i etapy w [docs/code-structure.md](../code-structure.md), a kroki wydania w [docs/RELEASE.md](../RELEASE.md). Pełny kontrakt serwera znajduje się w [docs/server-api-contract.md](../server-api-contract.md) i [docs/server-api-openapi.yaml](../server-api-openapi.yaml); źródło przewodnika to [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Wspieranie projektu

Jeśli DSH Customizer jest dla Ciebie pomocny, możesz postawić autorowi kawę. Wsparcie jest całkowicie dobrowolne i nigdy nie wpływa na licencję open source, funkcje ani aktualizacje.

- Grupa QQ: **391528810**
- [Kod QR Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [Kod QR WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Wpis w wtyczce: **Wspieraj projekt** na dole strony konfiguracji

## Licencja

MIT © 2026 zhangshiping
