# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · **Polski** · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

Dostosuj DeepSeek Harness za pomocą marki system niestandardowy i konfiguracji wdrożenia: zarządzaj konfiguracją serwera lub ręczną z poziomu strony ustawień wtyczki i przekaż agentowi serwerowemu publiczny adres dokumentacji integracji.

## Funkcje

- **Centrum konfiguracji**: jedna strona przełącza między **Konfiguracją serwera** i **Konfiguracją ręczną**, z wyraźnym stanem wybrania, ruchomym znacznikiem i płynnym przenikaniem treści.
- **Konfiguracja serwera**: podaj pełny adres bootstrapu, sprawdź go, przejrzyj podgląd, a następnie zastosuj. Błędy używają stabilnych, zlokalizowanych kodów błędów.
- **Konfiguracja ręczna**: nazwa marki, tytuł strony, nagłówek nowej sesji, logo/favicon, tryb interfejsu konta (natywne konto DSH lub konto systemu niestandardowego; wybór tego drugiego wymaga pełnych i poprawnych ustawień logowania i synchronizacji), interwał synchronizacji oraz opcjonalne punkty końcowe OAuth/entitlements. Ustawienia logowania mogą pozostać puste, gdy stosowana jest tylko marka i interfejs.
- **Obrazy lokalne**: Host sprawdza logotypy PNG/JPEG/WebP oraz favikony PNG/ICO/statyczny SVG, przechowuje je adresowane treścią w katalogu danych wtyczki, a konfiguracja zachowuje wyłącznie zarządzane odwołania lub adresy HTTPS.
- **Publiczna dokumentacja integracji**: jeden publiczny adres URL „Dokumentacja integracji serwera” z akcjami kopiowania i otwierania. Dokument zawiera linki do pełnego kontraktu i OpenAPI; strona nie kopiuje treści podpowiedzi ani lokalnych ścieżek względnych.
- **Motyw, język i animacje**: podąża za motywem i językiem DSH, obsługuje 19 języków (w tym arabski RTL) i preferencję ograniczenia ruchu.
- **Wspieraj projekt**: wpis w stopce pokazuje wersję, stronę projektu, pakiet npm, grupę QQ i kody QR do wpłat.

## Dwa źródła konfiguracji

- **Konfiguracja serwera** ma zastosowanie, gdy `serviceUrl` jest niepuste. Wtyczka weryfikuje wersję kontraktu bootstrapu, pola, pochodzenie adresów URL i listę dozwolonych punktów końcowych oraz pokazuje podsumowanie przed zapisem konfiguracji.
- **Konfiguracja ręczna** ma zastosowanie, gdy `serviceUrl` jest puste. Ustawienia marki i interfejsu można zapisać osobno; logowanie jest włączane tylko wtedy, gdy obecne są wszystkie punkty końcowe logowania i synchronizacji.
- Źródła nigdy nie są łączone. Przełączenie źródła czyści starą pamięć podręczną, zarządzane obrazy lub stary stan sesji; zapis odbywa się przez DSH `configEditor`.

## Zasoby dla twórców serwera

Sekcja „Dokumentacja integracji serwera” pokazuje wersjonowany adres publicznego przewodnika. Skopiuj go do agenta serwerowego; nie wysyłaj ścieżek wewnątrz katalogu instalacji wtyczki. Przewodnik wskazuje dokumenty kontraktu i OpenAPI z tej samej wersji wydania.

## Język i motyw

Obsługiwane języki: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Część języków jest wbudowana w DSH, a pozostałe zapewniają pakiety językowe DSH; wtyczka rejestruje każdy słownik. Nie ma własnego selektora motywu ani języka.

## Bieżący zakres

Najnowsze zaimplementowane funkcje, uwagi o zgodności i status weryfikacji znajdziesz w `CHANGELOG.md` w katalogu głównym repozytorium. Powierzchnie konta są teraz wybierane przez jeden tryb konta zamiast osobnego przełącznika ustawień konta.

## Dane i uprawnienia

- Konfiguracja znajduje się w bieżącym profilu DSH i jest zapisywana przez `configEditor`.
- Obrazy lokalne i pamięć podręczna bootstrapu znajdują się w katalogu danych wtyczki i są udostępniane przez uwierzytelnione trasy pętli zwrotnej z weryfikacją nagłówków Host/Origin dla żądań.
- To wydanie nie żąda ani nie przechowuje tokenów pracowników ani poświadczeń modeli/MCP.

## Licencja

MIT
