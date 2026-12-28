# DSH Customizer

Personalizza DeepSeek Harness con branding CRM e configurazione della distribuzione: gestisci la configurazione del server o quella manuale locale dalla pagina delle impostazioni del plugin e consegna direttamente a un agente server l'URL del documento di integrazione pubblico.

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · **Italiano** · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

## Funzionalità

- **Centro di configurazione**: un'unica pagina alterna **Configurazione del server** e **Configurazione manuale**, con uno stato selezionato chiaro, un indicatore scorrevole e una transizione in dissolvenza dei contenuti.
- **Configurazione del server**: inserisci l'URL bootstrap completo, convalidalo e visualizza l'anteprima, quindi applicalo. Gli errori usano codici di errore localizzati e stabili.
- **Configurazione manuale**: nome del marchio, titolo della pagina, logo/favicon, punto di accesso all'account, visibilità delle impostazioni ufficiali dell'account, intervallo di sincronizzazione, testo per il login ed endpoint OAuth/sincronizzazione. Qui non si inseriscono mai nomi utente, password o token di modello/MCP.
- **Immagini locali**: l'Host convalida logo PNG/JPEG/WebP e favicon PNG/ICO/SVG statici, li archivia per indirizzo del contenuto nella directory dati del plugin e la configurazione conserva solo riferimenti gestiti o URL HTTPS.
- **Documentazione di integrazione pubblica**: un URL pubblico “Documentazione di integrazione del server” con azioni di copia e apertura. Quel documento rimanda al contratto completo e a OpenAPI; la pagina non copia il corpo del prompt né percorsi relativi locali.
- **Tema, lingua e animazioni**: segue tema e lingua di DSH, supporta 19 lingue (incluso l'arabo RTL) e la preferenza di riduzione del movimento.
- **Supporta il progetto**: una voce a piè di pagina mostra versione, homepage del progetto, pacchetto npm, gruppo QQ e codici QR per le donazioni.

## Due origini di configurazione

- **Configurazione del server** si applica quando `serviceUrl` non è vuoto. Il plugin convalida versione del contratto bootstrap, campi, origini degli URL e allowlist degli endpoint, e mostra un riepilogo prima di scrivere la configurazione.
- **Configurazione manuale** si applica quando `serviceUrl` è vuoto. Le impostazioni di brand e interfaccia possono essere salvate da sole; il login è abilitato solo quando tutti gli endpoint di login e sincronizzazione sono presenti.
- Le origini non vengono mai unite. Cambiare origine svuota la vecchia cache, elimina le immagini gestite o il vecchio stato di sessione; il salvataggio passa attraverso `configEditor` di DSH.

## Risorse per lo sviluppo server

La sezione “Documentazione di integrazione del server” mostra un URL pubblico e versionato della guida. Copialo per un agente server; non inviare percorsi all'interno della directory di installazione del plugin. La guida rimanda ai documenti del contratto e di OpenAPI della stessa versione di rilascio.

## Lingua e tema

Localizzazioni supportate: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Alcune localizzazioni sono integrate in DSH e le altre sono fornite dai language pack di DSH; il plugin registra ogni dizionario. Non dispone di un proprio selettore di tema o lingua.

## Ambito attuale (0.1.x)

Questa versione implementa il centro di configurazione, convalida/anteprima del bootstrap server, configurazione manuale, immagini locali gestite, URL del documento pubblico, voce di supporto e interfaccia in 19 lingue. **Non ancora implementati**: login OAuth + PKCE e credenziali, sincronizzazione degli entitlements, routing dei modelli, collegamento di MCP, distribuzione delle skill, applicazione della visibilità dell'interfaccia dell'account. Le versioni successive useranno la stessa configurazione per queste capacità. Il branding dell'interfaccia principale di DSH è ora applicato: logo e nome della barra laterale e il simbolo della nuova sessione seguono la configurazione attiva; rimuovendo la configurazione viene ripristinato il brand ufficiale di DSH.

## Dati e autorizzazioni

- La configurazione risiede nel profilo DSH corrente e viene scritta tramite `configEditor`.
- Le immagini locali e la cache del bootstrap risiedono nella directory dati del plugin e vengono servite tramite route loopback autenticate con protezione delle richieste Host/Origin.
- Questa versione non richiede né memorizza token dei dipendenti o credenziali di modello/MCP.

## Licenza

MIT
