# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · [Français](DETAIL.fr.md) · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · **Português** · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

Personalize o DeepSeek Harness com marca CRM e configuração de implantação: gerencie a configuração do servidor ou a configuração manual local na página de configurações do plugin e entregue uma URL pública do documento de integração diretamente a um agente de servidor.

## Recursos

- **Centro de configuração**: uma página alterna entre **Configuração do servidor** e **Configuração manual**, com estado selecionado claro, marcador deslizante e transição de fade do conteúdo.
- **Configuração do servidor**: informe a URL de bootstrap completa, valide e visualize-a e depois aplique-a. Falhas usam códigos de erro localizados e estáveis.
- **Configuração manual**: nome da marca, título da página, logotipo/favicon, entrada de conta, visibilidade das configurações oficiais da conta, intervalo de sincronização, texto de login e endpoints OAuth/sincronização. Nomes de usuário, senhas e tokens de modelo/MCP nunca são inseridos aqui.
- **Imagens locais**: o Host valida logotipos PNG/JPEG/WebP e favicons PNG/ICO/SVG estático, armazena-os por endereço de conteúdo no diretório de dados do plugin, e a configuração mantém apenas referências gerenciadas ou URLs HTTPS.
- **Documentação pública de integração**: uma URL pública de “Documentação de integração do servidor” com ações de copiar e abrir. Esse documento contém links para o contrato completo e o OpenAPI; a página não copia o corpo do prompt nem caminhos relativos locais.
- **Tema, idioma e movimento**: acompanha o tema e o idioma do DSH, suporta 19 idiomas (incluindo árabe RTL) e a preferência de reduzir movimento.
- **Apoie o projeto**: um item no rodapé mostra versão, site do projeto, pacote npm, grupo QQ e QR codes de doação.

## Duas fontes de configuração

- **Configuração do servidor** se aplica quando `serviceUrl` não está vazio. O plugin valida a versão do contrato de bootstrap, os campos, as origens de URL e a lista de permissões de endpoints, e mostra um resumo antes de gravar a configuração.
- **Configuração manual** se aplica quando `serviceUrl` está vazio. As configurações de marca e interface podem ser salvas sozinhas; o login só é habilitado quando todos os endpoints de login e sincronização estão presentes.
- As fontes nunca são mescladas. Alternar as fontes limpa o cache antigo, as imagens gerenciadas ou o estado de sessão antigo; o salvamento passa pelo `configEditor` do DSH.

## Recursos para desenvolvimento do servidor

A seção “Documentação de integração do servidor” mostra uma URL versionada do guia público. Copie-a para um agente de servidor; não envie caminhos dentro do diretório de instalação do plugin. O guia aponta para documentos de contrato e OpenAPI da mesma versão de lançamento.

## Idioma e tema

Idiomas suportados: `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Alguns idiomas são integrados ao DSH e os demais são fornecidos pelos pacotes de idioma do DSH; o plugin registra todos os dicionários. Ele não tem seletor próprio de tema ou idioma.

## Escopo atual (0.1.x)

Esta versão implementa o centro de configuração, validação/prévia de bootstrap do servidor, configuração manual, imagens locais, URL pública da documentação, entrada de apoio e interface em 19 idiomas. **Ainda não implementado**: login OAuth + PKCE e credenciais, sincronização de entitlements, roteamento de modelos, montagem de MCP, entrega de habilidades, aplicação da visibilidade da interface da conta. Versões futuras consumirão a mesma configuração para esses recursos. A marca da interface principal do DSH agora é aplicada: o logotipo e o nome da barra lateral e o símbolo da tela de nova sessão seguem a configuração ativa; remover a configuração restaura a marca oficial do DSH.

## Dados e permissões

- A configuração fica no perfil DSH atual e é gravada pelo `configEditor`.
- As imagens locais e o cache de bootstrap ficam no diretório de dados do plugin e são servidos por rotas de loopback autenticadas com proteção de Host/Origin nas solicitações.
- Esta versão não solicita nem armazena tokens de funcionários ou credenciais de modelo/MCP.

## Licença

MIT
