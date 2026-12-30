# DSH Customizer · dsh-customizer

**Wizualne centrum konfiguracji dla DeepSeek Harness: dostosuj DSH za pomocą marki system niestandardowy, logo, wejścia do konta oraz opcjonalnych punktów końcowych logowania i synchronizacji. Obsługuje konfigurację zarządzaną przez serwer, lokalną konfigurację ręczną, zarządzane obrazy lokalne i publiczną dokumentację integracji, którą agenci serwerowi mogą czytać bezpośrednio.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · **Polski** · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.2.5 · DSH `^0.4.0-rc.1` · MIT

## Podgląd

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Co rozwiązuje

Gdy organizacja wdraża DSH, marka, punkt wejścia logowania i punkty końcowe synchronizacji są zwykle zarządzane przez serwer system niestandardowy, a nie wprowadzane przez każdego pracownika na każdym komputerze. DSH Customizer dodaje centrum konfiguracji w **Wtyczki → DSH Customizer → Ustawienia**. Administrator wdrożenia może podać adres URL bootstrapu serwera i wyświetlić podgląd konfiguracji lub bez serwera skonfigurować markę i interfejs ręcznie. Te dwa źródła wykluczają się wzajemnie i nigdy nie są łączone.

## Funkcje

- **Konfiguracja zarządzana przez serwer**: podaj pełny adres URL bootstrapu; wtyczka pobiera i weryfikuje odpowiedź kontraktu 1.x, pokazuje podgląd i zapisuje dopiero po potwierdzeniu. Błędy pokazują przyczynę i nigdy nie przełączają po cichu na tryb ręczny.
- **Konfiguracja ręczna**: nazwa marki, tytuł strony, nagłówek nowej sesji, logo/favicon, tryb interfejsu konta (natywne konto DSH lub konto systemu niestandardowego; wybór tego drugiego wymaga pełnych i poprawnych ustawień logowania i synchronizacji), interwał synchronizacji oraz opcjonalne punkty końcowe OAuth/entitlements. Ustawienia logowania mogą pozostać puste, gdy stosowana jest tylko marka i interfejs.
- **Zarządzane obrazy lokalne**: logotypy PNG/JPEG/WebP oraz favikony PNG/ICO/statyczny SVG. Host sprawdza format, wymiary i rozmiar, zapisuje zawartość w katalogu danych wtyczki według skrótu treści i zapisuje w konfiguracji wyłącznie odwołanie `asset:<id>` — nigdy oryginalną ścieżkę lokalną.
- **Tryb zgodności ikony aplikacji pulpitu (macOS / Windows / Linux AppImage)**: strona ustawień zyskuje sekcję **Ikona aplikacji komputerowej**, która po całkowitym zamknięciu DSH stosuje aktywny logotyp marki (kwadratowy, zalecane ≥512 px; w Windows/Linux wymagany PNG) jako ikonę lokalnej aplikacji pulpitu. Obsługuje anulowanie oczekującej zmiany, wycofanie w razie błędu, **Przywróć domyślną ikonę** oraz skrypt odzyskiwania offline, gdy nie można otworzyć strony ustawień; macOS tymczasowo przechodzi na podpis ad-hoc, Windows modyfikuje zasoby ikony zainstalowanego programu i usuwa certyfikat Authenticode z poprawionej kopii, a Linux zmienia tylko wpis launchera i ikonę bieżącego użytkownika. Windows/Linux nie zostały jeszcze zweryfikowane od początku do końca na rzeczywistych komputerach, więc przetestuj je przed użyciem produkcyjnym; aktualizacja DSH może wymagać ponownego zastosowania. Zobacz [docs/desktop-icon-compat.md](../desktop-icon-compat.md) i [propozycję rozszerzenia upstream](../upstream-desktop-app-icon-rfc.md).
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

1. W **Konfiguracji serwera** wklej pełny adres bootstrapu z serwera system niestandardowy, kliknij **Zweryfikuj i wczytaj konfigurację**, przejrzyj podgląd, a następnie kliknij **Zastosuj konfigurację**.
2. Bez serwera przełącz na **Konfigurację ręczną**, wpisz nazwę marki i zapisz. W razie potrzeby uzupełnij logo, favicon, wejście do konta, interwał synchronizacji oraz kompletne punkty końcowe logowania i synchronizacji.
3. Aby zastosować markę jako ikonę lokalnej aplikacji pulpitu, kliknij **Zastosuj jako ikonę aplikacji** w sekcji **Ikona aplikacji komputerowej**, a następnie całkowicie zamknij DSH i uruchom je ponownie. Możesz anulować przed zamknięciem i w dowolnej chwili przywrócić domyślną ikonę.
4. W **Dokumentacji integracji serwera** skopiuj publiczny adres dokumentu i wyślij go agentowi serwerowemu. Dokument zawiera linki do pełnego kontraktu i OpenAPI.
5. Aby usunąć konfigurację, użyj **Usuń konfigurację** w sekcji aktywnej konfiguracji i potwierdź. Usunięcie czyści pamięć podręczną wtyczki, zarządzane obrazy i późniejszy stan wtyczki, nie naruszając natywnych kont DSH.

## Integracja serwera

Publiczny przewodnik integracji (dostępny po opublikowaniu `@laraveladmin/dsh-customizer@0.2.5`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.2.5/lib/SERVER_AGENT_GUIDE.md`

Przewodnik zawiera linki publiczne do pełnego kontraktu i OpenAPI z przypiętą wersją. Implementacje serwerowe nie mogą polegać na lokalnych ścieżkach w katalogu instalacji wtyczki; publiczny kontrakt i OpenAPI są jedynym źródłem prawdy.

## Zakres bieżący

Najnowsze zaimplementowane funkcje, uwagi o zgodności i status weryfikacji znajdziesz w `CHANGELOG.md` w katalogu głównym repozytorium. Powierzchnie konta są teraz wybierane przez jeden tryb konta zamiast osobnego przełącznika ustawień konta.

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
