# DSH Customizer · dsh-customizer

**Un centro di configurazione visivo per DeepSeek Harness: personalizza DSH con un nome CRM, un logo, un punto di accesso all'account ed endpoint opzionali di login/sincronizzazione. Supporta la configurazione gestita dal server, la configurazione manuale locale, le immagini locali gestite e un documento di integrazione pubblico che gli agenti server possono leggere direttamente.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · **Italiano** · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## Anteprima

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Cosa risolve

Quando un'organizzazione distribuisce DSH, branding, punto di accesso al login ed endpoint di sincronizzazione sono di solito gestiti dal server CRM anziché inseriti da ogni dipendente su ogni macchina. DSH Customizer aggiunge un centro di configurazione in **Plugin → DSH Customizer → Impostazioni**. Un amministratore della distribuzione può inserire l'URL bootstrap del server e visualizzare l'anteprima della sua configurazione, oppure configurare manualmente brand e interfaccia quando non esiste un server. Le due origini sono mutuamente esclusive e non vengono mai unite.

## Funzionalità

- **Configurazione gestita dal server**: inserisci l'URL bootstrap completo; il plugin recupera e convalida una risposta del contratto 1.x, mostra un'anteprima e salva solo dopo la conferma. In caso di errore mostra il motivo e non passa mai in modo silenzioso alla configurazione manuale.
- **Configurazione manuale**: nome del marchio, titolo della pagina, logo/favicon, punto di accesso all'account nell'angolo in basso a sinistra, visibilità delle impostazioni ufficiali dell'account, intervallo di sincronizzazione ed endpoint OAuth/entitlements opzionali. Le impostazioni di brand e interfaccia possono essere salvate anche quando gli endpoint di login e sincronizzazione sono incompleti.
- **Immagini locali gestite**: logo PNG/JPEG/WebP e favicon PNG/ICO/SVG statici. L'Host convalida formato, dimensioni e peso, archivia il contenuto nella directory dati del plugin in base all'hash del contenuto e salva nella configurazione solo un riferimento `asset:<id>`, mai il percorso locale originale.
- **URL del documento di integrazione pubblico**: la sezione “Documentazione di integrazione del server” mostra un unico URL pubblico del documento, con **Copia URL della documentazione** e **Apri documentazione**. Un agente server può leggere quell'URL per raggiungere la guida all'integrazione, il contratto completo e OpenAPI; la pagina non copia più l'intero prompt né i percorsi relativi alla cartella di installazione del plugin.
- **Tema e animazioni**: la pagina usa i token del tema `--dsw-alias-*` di DSH e segue i temi chiaro/scuro di DSH. Le schede hanno uno stato selezionato chiaro con una transizione di scorrimento/dissolvenza che rispetta la preferenza di riduzione del movimento del sistema.
- **19 lingue dell'interfaccia**: segue la lingua attiva di DSH: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; l'arabo usa un layout RTL.
- **Supporta il progetto**: la voce a piè di pagina mostra versione, homepage del progetto, pacchetto npm, gruppo QQ e codici QR per le donazioni.
- **Salvataggio sicuro**: la configurazione viene salvata solo tramite `configEditor` di DSH. Le route API dell'Host ascoltano solo su loopback e controllano l'origine della richiesta.

## Installazione

Dopo il rilascio, cerca `DSH Customizer` o `@laraveladmin/dsh-customizer` nel marketplace dei plugin di DSH. Puoi anche aggiungere il file `market/index.json` di questo repository come origine indice personalizzata e cercare lì.

Chiedi a un agente di installarlo:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Per un checkout locale durante lo sviluppo, scegli questa directory in **Plugin → Aggiungi plugin**, oppure chiama `install_bundle` di `plugin_manager` con il percorso assoluto della directory. In seguito apri **Plugin → DSH Customizer → Impostazioni**. Non modificare mai manualmente `package.json` o `cordis.patch.yml` del profilo.

## Utilizzo

1. In **Configurazione del server**, incolla l'URL bootstrap completo fornito dal server CRM, fai clic su **Verifica e carica**, controlla l'anteprima, quindi fai clic su **Applica configurazione**.
2. Se non disponi di un server, passa a **Configurazione manuale**, inserisci un nome del marchio e salva. Compila logo, favicon, punto di accesso all'account, intervallo di sincronizzazione ed endpoint completi di login/sincronizzazione secondo necessità.
3. In **Documentazione di integrazione del server**, copia l'URL pubblico del documento e invialo al tuo agente server. Il documento rimanda al contratto completo e a OpenAPI.
4. Per rimuovere la configurazione, usa **Rimuovi configurazione** nella sezione della configurazione attiva e conferma. La rimozione svuota la cache del plugin, elimina le immagini gestite e azzera lo stato successivo del plugin senza influire sugli account nativi di DSH.

## Integrazione server

Guida all'integrazione pubblica (disponibile dopo la pubblicazione di `@laraveladmin/dsh-customizer@0.1.1`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

La guida contiene collegamenti pubblici con versione fissata al contratto completo e a OpenAPI. Le implementazioni server non devono basarsi su percorsi locali nella directory di installazione del plugin; il contratto pubblico e OpenAPI sono l'unica fonte di verità.

## Ambito attuale (0.1.x)

Questa versione implementa il centro di configurazione, convalida/anteprima del bootstrap server, configurazione manuale, immagini locali gestite, rimozione della configurazione, URL del documento pubblico, voce di supporto e interfaccia completa in 19 lingue. **Non ancora implementati**: login OAuth e archiviazione dei token, sincronizzazione degli entitlements, routing dei modelli e modelli predefiniti, collegamento dinamico di MCP, distribuzione delle skill, applicazione della visibilità dell'interfaccia dell'account. Non considerare queste capacità pianificate come già disponibili in questa versione. Il branding dell'interfaccia principale di DSH è ora applicato: logo e nome della barra laterale e il simbolo della nuova sessione seguono la configurazione attiva; rimuovendo la configurazione viene ripristinato il brand ufficiale di DSH.

## Sviluppo

```bash
pnpm install
pnpm run build       # genera lib/client.js e la guida pubblica lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # i file di codice scritti a mano devono restare <= 800 righe
pnpm test            # test runner Node
pnpm run verify      # build + controllo righe + test
pnpm run index       # genera market/index.json
pnpm run docs:check  # verifica gli URL della documentazione pubblica dopo il rilascio
```

Le regole del progetto sono in [AGENTS.md](../../AGENTS.md), architettura e milestone in [docs/code-structure.md](../code-structure.md), i passaggi di rilascio in [docs/RELEASE.md](../RELEASE.md). Il contratto server completo è in [docs/server-api-contract.md](../server-api-contract.md) e [docs/server-api-openapi.yaml](../server-api-openapi.yaml); il sorgente della guida è [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Supporta il progetto

Se DSH Customizer ti è utile, puoi offrire un caffè all'autore. Il supporto è del tutto volontario e non influisce mai sulla licenza open source, sulle funzionalità o sugli aggiornamenti.

- Gruppo QQ: **391528810**
- [Codice QR Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [Codice QR WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Voce nel plugin: **Supporta il progetto** in fondo alla pagina di configurazione

## Licenza

MIT © 2026 zhangshiping
