# DSH Customizer · dsh-customizer

**Um centro de configuração visual para o DeepSeek Harness: personalize o DSH com marca CRM, logotipo, entrada de conta e endpoints opcionais de login/sincronização. Oferece configuração gerenciada pelo servidor, configuração manual local, imagens locais gerenciadas e um documento público de integração que agentes de servidor podem ler diretamente.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · [Français](fr.md) · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · **Português** · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.1 · DSH `^0.4.0-rc.1` · MIT

## Prévia

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## O que ele resolve

Quando uma organização implanta o DSH, a marca, a entrada de login e os endpoints de sincronização costumam ser gerenciados pelo servidor CRM, em vez de preenchidos por cada funcionário em cada máquina. O DSH Customizer adiciona um centro de configuração em **Plugins → DSH Customizer → Configurações**. Um administrador de implantação pode informar a URL de bootstrap do servidor e visualizar a configuração, ou configurar manualmente a marca e a interface quando não há servidor. As duas fontes são mutuamente exclusivas e nunca são mescladas.

## Recursos

- **Configuração gerenciada pelo servidor**: informe a URL de bootstrap completa; o plugin busca e valida uma resposta do contrato 1.x, mostra uma prévia e salva somente após a confirmação. Falhas exibem o motivo e nunca recorrem silenciosamente à configuração manual.
- **Configuração manual**: nome da marca, título da página, logotipo/favicon, entrada de conta no canto inferior esquerdo, visibilidade das configurações oficiais da conta, intervalo de sincronização e endpoints opcionais de OAuth/entitlements. As configurações de marca e interface ainda podem ser salvas quando os endpoints de login e sincronização estão incompletos.
- **Imagens locais gerenciadas**: logotipos PNG/JPEG/WebP e favicons PNG/ICO/SVG estático. O Host verifica formato, dimensões e tamanho, armazena o conteúdo no diretório de dados do plugin por hash de conteúdo e salva na configuração apenas uma referência `asset:<id>` — nunca o caminho local original.
- **URL pública da documentação de integração**: a seção “Documentação de integração do servidor” exibe uma URL de documento publicada publicamente com **Copiar URL da documentação** e **Abrir documentação**. Um agente de servidor pode ler essa URL para acessar o guia de integração, o contrato completo e o OpenAPI; a página não copia mais o prompt completo nem caminhos relativos de instalação do plugin.
- **Tema e movimento**: a página usa os tokens de tema `--dsw-alias-*` do DSH e acompanha os temas claro/escuro do DSH. As abas têm um estado selecionado claro, com transição de deslizamento/fade que respeita a preferência do sistema de reduzir movimento.
- **19 idiomas de interface**: acompanha o idioma ativo do DSH: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`; o árabe usa layout RTL.
- **Apoie o projeto**: um item no rodapé expande versão, site do projeto, pacote npm, grupo QQ e QR codes de doação.
- **Persistência segura**: a configuração é salva somente pelo `configEditor` do DSH. As rotas da API do Host escutam apenas no loopback e verificam a origem da solicitação.

## Instalação

Após o lançamento, pesquise `DSH Customizer` ou `@laraveladmin/dsh-customizer` no mercado de plugins do DSH. Você também pode adicionar o `market/index.json` deste repositório como fonte de índice personalizada e pesquisar por lá.

Peça a um agente para instalar:

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Para um checkout local durante o desenvolvimento, selecione este diretório em **Plugins → Adicionar plugin**, ou use o `install_bundle` do `plugin_manager` com o caminho absoluto do diretório. Depois abra **Plugins → DSH Customizer → Configurações**. Nunca edite manualmente o `package.json` ou o `cordis.patch.yml` do perfil.

## Uso

1. Em **Configuração do servidor**, cole a URL de bootstrap completa do servidor CRM, clique em **Verificar e carregar configuração**, revise a prévia e clique em **Aplicar configuração**.
2. Sem um servidor, mude para **Configuração manual**, informe um nome de marca e salve. Preencha o logotipo, o favicon, a entrada de conta, o intervalo de sincronização e os endpoints completos de login/sincronização conforme necessário.
3. Em **Documentação de integração do servidor**, copie a URL pública do documento e envie-a ao agente de servidor. O documento leva ao contrato completo e ao OpenAPI.
4. Para remover a configuração, use **Remover configuração** na seção de configuração ativa e confirme. A remoção limpa o cache do plugin, as imagens gerenciadas e o estado posterior do plugin, sem afetar as contas nativas do DSH.

## Integração com o servidor

Guia público de integração (disponível após publicar `@laraveladmin/dsh-customizer@0.1.1`):

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.1/lib/SERVER_AGENT_GUIDE.md`

O guia contém links públicos fixados por versão para o contrato completo e o OpenAPI. Implementações de servidor não devem depender de caminhos locais dentro do diretório de instalação do plugin; o contrato público e o OpenAPI são a única fonte de verdade.

## Escopo atual (0.1.x)

Esta versão implementa o centro de configuração, a validação/prévia de bootstrap do servidor, a configuração manual, as imagens locais gerenciadas, a remoção de configuração, a URL pública da documentação, o item de apoio ao projeto e a interface completa em vários idiomas. **Ainda não implementado**: login OAuth e armazenamento de tokens, sincronização de entitlements, roteamento de modelos e modelos padrão, montagem dinâmica de MCP, entrega de habilidades, aplicação da visibilidade da interface da conta. Não trate esses recursos planejados como já disponíveis nesta versão. A marca da interface principal do DSH agora é aplicada: o logotipo e o nome da barra lateral e o símbolo da tela de nova sessão seguem a configuração ativa; remover a configuração restaura a marca oficial do DSH.

## Desenvolvimento

```bash
pnpm install
pnpm run build       # gera lib/client.js e o guia público lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # arquivos de código escritos à mão devem ter <= 800 linhas
pnpm test            # executor de testes do Node
pnpm run verify      # build + verificação de linhas + testes
pnpm run index       # gera market/index.json
pnpm run docs:check  # verifica a disponibilidade das URLs públicas de documentação após publicar
```

As regras do projeto estão em [AGENTS.md](../../AGENTS.md), a arquitetura e os marcos em [docs/code-structure.md](../code-structure.md), e as etapas de lançamento em [docs/RELEASE.md](../RELEASE.md). O contrato completo do servidor está em [docs/server-api-contract.md](../server-api-contract.md) e [docs/server-api-openapi.yaml](../server-api-openapi.yaml); a fonte do guia é [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Apoie o projeto

Se o DSH Customizer for útil para você, você pode pagar um café ao autor. O apoio é totalmente voluntário e nunca afeta a licença open source, os recursos ou as atualizações.

- Grupo QQ: **391528810**
- [QR code do Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [QR code do WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- No plugin: **Apoie o projeto** no final da página de configuração

## Licença

MIT © 2026 zhangshiping
