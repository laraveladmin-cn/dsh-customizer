# DSH Customizer · dsh-customizer

**Un centre de configuration visuel pour DeepSeek Harness : personnalisez DSH avec un nom de CRM, un logo, un accès au compte et des endpoints de connexion/synchronisation facultatifs. Il prend en charge la configuration gérée par le serveur, la configuration manuelle locale, les images locales gérées et un document d'intégration public que les agents serveur peuvent lire directement.**

[简体中文](../../README.md) · [繁體中文](zh-Hant.md) · [English](en.md) · [العربية](ar.md) · [Deutsch](de.md) · [Español](es.md) · **Français** · [हिन्दी](hi.md) · [Bahasa Indonesia](id.md) · [Italiano](it.md) · [日本語](ja.md) · [한국어](ko.md) · [Nederlands](nl.md) · [Polski](pl.md) · [Português](pt.md) · [Русский](ru.md) · [ไทย](th.md) · [Türkçe](tr.md) · [Tiếng Việt](vi.md)

`@laraveladmin/dsh-customizer` · v0.1.2 · DSH `^0.4.0-rc.1` · MIT

## Aperçu

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](../images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](../images/market/applied.zh.webp) | ![Dark applied interface](../images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](../images/market/config.en.webp) | ![Support dialog](../images/market/support.en.webp) |

## Ce que cela résout

Lorsqu'une organisation déploie DSH, l'image de marque, l'accès à la connexion et les endpoints de synchronisation sont généralement gérés par le serveur CRM plutôt que saisis par chaque employé sur chaque machine. DSH Customizer ajoute un centre de configuration sous **Plugins → DSH Customizer → Paramètres**. Un administrateur de déploiement peut saisir une URL de bootstrap du serveur et prévisualiser sa configuration, ou configurer manuellement la marque et l'interface en l'absence de serveur. Les deux sources sont mutuellement exclusives et ne sont jamais fusionnées.

## Fonctionnalités

- **Configuration gérée par le serveur** : saisissez l'URL de bootstrap complète ; le plugin récupère et valide une réponse du contrat 1.x, affiche un aperçu et n'enregistre qu'après confirmation. Les échecs affichent la raison et ne se replient jamais silencieusement sur la configuration manuelle.
- **Configuration manuelle** : nom de marque, titre de page, logo/favicon, accès au compte dans le coin inférieur gauche, visibilité des paramètres de compte officiels, intervalle de synchronisation et endpoints OAuth/entitlements facultatifs. Les paramètres de marque et d'interface peuvent toujours être enregistrés lorsque les endpoints de connexion et de synchronisation sont incomplets.
- **Images locales gérées** : logos PNG/JPEG/WebP et favicons PNG/ICO/SVG statique. L'hôte vérifie le format, les dimensions et la taille, stocke le contenu dans le répertoire de données du plugin par adressage de contenu et n'enregistre dans la configuration qu'une référence `asset:<id>`, jamais le chemin local d'origine.
- **URL publique du document d'intégration** : la section « Documentation d'intégration serveur » affiche une URL de document publiée publiquement avec **Copier l'URL de la doc** et **Ouvrir la doc**. Un agent serveur peut lire cette URL pour accéder au guide d'intégration, au contrat complet et à OpenAPI ; la page ne copie plus l'intégralité du prompt ni les chemins relatifs d'installation du plugin.
- **Thème et animations** : la page utilise les jetons de thème DSH `--dsw-alias-*` et suit les thèmes clair et sombre de DSH. Les onglets ont un état sélectionné clair avec une transition glissante/fondu qui respecte la préférence système de réduction des animations.
- **19 langues d'interface** : suit la locale DSH active : `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi` ; l'arabe utilise une mise en page RTL.
- **Soutenir le projet** : une entrée en pied de page déploie la version, la page du projet, le paquet npm, le groupe QQ et les QR codes de don.
- **Persistance sécurisée** : la configuration est enregistrée uniquement via le `configEditor` de DSH. Les routes de l'API Host sont limitées à la boucle locale et vérifient l'origine de la requête.

## Installation

Après la publication, recherchez `DSH Customizer` ou `@laraveladmin/dsh-customizer` dans le marché de plugins DSH. Vous pouvez également ajouter le fichier `market/index.json` de ce dépôt comme source d'index personnalisée et y effectuer une recherche.

Demandez à un agent de l'installer :

```text
plugin_manager action: install_bundle target: @laraveladmin/dsh-customizer
```

Pour un checkout local pendant le développement, choisissez ce répertoire dans **Plugins → Ajouter un plugin**, ou appelez l'action `install_bundle` de `plugin_manager` avec le chemin absolu du répertoire. Ouvrez ensuite **Plugins → DSH Customizer → Paramètres**. Ne modifiez jamais manuellement le `package.json` ou le `cordis.patch.yml` du profil.

## Utilisation

1. Dans **Configuration du serveur**, collez l'URL de bootstrap complète de votre serveur CRM, cliquez sur **Vérifier et charger la configuration**, examinez l'aperçu, puis cliquez sur **Appliquer la configuration**.
2. Sans serveur, passez à **Configuration manuelle**, saisissez un nom de marque et enregistrez. Renseignez le logo, le favicon, l'accès au compte, l'intervalle de synchronisation et les endpoints de connexion/synchronisation complets selon vos besoins.
3. Dans **Documentation d'intégration serveur**, copiez l'URL publique du document et envoyez-la à votre agent serveur. Le document renvoie au contrat complet et à OpenAPI.
4. Pour supprimer la configuration, utilisez **Supprimer la configuration** dans la section de configuration active et confirmez. La suppression efface le cache du plugin, les images gérées et l'état ultérieur du plugin sans affecter les comptes DSH natifs.

## Intégration serveur

Guide d'intégration public (disponible après publication de `@laraveladmin/dsh-customizer@0.1.2`) :

`https://fastly.jsdelivr.net/npm/@laraveladmin/dsh-customizer@0.1.2/lib/SERVER_AGENT_GUIDE.md`

Le guide contient des liens publics épinglés à la version vers le contrat complet et OpenAPI. Les implémentations serveur ne doivent pas s'appuyer sur des chemins locaux situés dans le répertoire d'installation du plugin ; le contrat public et OpenAPI constituent l'unique source de vérité.

## Périmètre actuel (0.1.x)

Cette version implémente le centre de configuration, la validation et l'aperçu du bootstrap serveur, la configuration manuelle, les images locales gérées, la suppression de la configuration, l'URL publique de la documentation, l'entrée de soutien et l'interface entièrement multilingue. **Pas encore implémenté** : connexion OAuth et stockage des jetons, synchronisation des entitlements, routage des modèles et modèles par défaut, montage dynamique de MCP, livraison des skills, application de la visibilité de l'interface de compte. Ne considérez pas ces fonctionnalités planifiées comme déjà disponibles dans cette version. La marque de l'interface principale de DSH est désormais appliquée : le logo et le nom de la barre latérale ainsi que le symbole du nouvel écran de session suivent la configuration active ; supprimer la configuration restaure la marque officielle de DSH.

## Développement

```bash
pnpm install
pnpm run build       # génère lib/client.js et le guide public lib/SERVER_AGENT_GUIDE.md
pnpm run check:lines # les fichiers de code écrits à la main doivent rester ≤ 800 lignes
pnpm test            # lanceur de tests Node
pnpm run verify      # build + contrôle des lignes + tests
pnpm run index       # génère market/index.json
pnpm run docs:check  # vérifie les URL publiques de documentation après publication
```

Les règles du projet sont dans [AGENTS.md](../../AGENTS.md), l'architecture et les jalons dans [docs/code-structure.md](../code-structure.md), et les étapes de publication dans [docs/RELEASE.md](../RELEASE.md). Le contrat serveur complet se trouve dans [docs/server-api-contract.md](../server-api-contract.md) et [docs/server-api-openapi.yaml](../server-api-openapi.yaml) ; la source du guide est [docs/SERVER_AGENT_GUIDE.md](../SERVER_AGENT_GUIDE.md).

## Soutenir le projet

Si DSH Customizer vous est utile, vous pouvez offrir un café à l'auteur. Le soutien est entièrement volontaire et n'affecte jamais la licence open source, les fonctionnalités ou les mises à jour.

- Groupe QQ : **391528810**
- [QR code Alipay](https://www.laraveladmin.cn/dist/img/alipay.jpg) · [QR code WeChat Pay](https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg)
- Entrée dans le plugin : **Soutenir le projet** en bas de la page de configuration

## Licence

MIT © 2026 zhangshiping
