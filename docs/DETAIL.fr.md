# DSH Customizer

[简体中文](DETAIL.md) · [繁體中文](DETAIL.zh-Hant.md) · [English](DETAIL.en.md) · [العربية](DETAIL.ar.md) · [Deutsch](DETAIL.de.md) · [Español](DETAIL.es.md) · **Français** · [हिन्दी](DETAIL.hi.md) · [Bahasa Indonesia](DETAIL.id.md) · [Italiano](DETAIL.it.md) · [日本語](DETAIL.ja.md) · [한국어](DETAIL.ko.md) · [Nederlands](DETAIL.nl.md) · [Polski](DETAIL.pl.md) · [Português](DETAIL.pt.md) · [Русский](DETAIL.ru.md) · [ไทย](DETAIL.th.md) · [Türkçe](DETAIL.tr.md) · [Tiếng Việt](DETAIL.vi.md)

![Applied DSH main interface: custom sidebar brand mark and name, new-session hero mark, and custom hero headline](images/market/applied.en.webp)

| Chinese UI (light) | Dark theme (English) |
| --- | --- |
| ![Chinese applied interface](images/market/applied.zh.webp) | ![Dark applied interface](images/market/applied.dark.en.webp) |

| Plugin settings page (manual setup) | Support dialog |
| --- | --- |
| ![Plugin settings page](images/market/config.en.webp) | ![Support dialog](images/market/support.en.webp) |

Personnalisez DeepSeek Harness avec l'image de marque CRM et la configuration de déploiement : gérez la configuration gérée par le serveur ou la configuration manuelle locale depuis la page de paramètres du plugin et remettez directement l'URL d'un document d'intégration public à un agent serveur.

## Fonctionnalités

- **Centre de configuration** : une page bascule entre **Configuration du serveur** et **Configuration manuelle**, avec un état sélectionné clair, un marqueur glissant et une transition de fondu du contenu.
- **Configuration du serveur** : saisissez l'URL de bootstrap complète, validez-la et prévisualisez-la, puis appliquez-la. Les échecs utilisent des codes d'erreur localisés stables.
- **Configuration manuelle** : nom de marque, titre de page, logo/favicon, accès au compte, visibilité des paramètres de compte officiels, intervalle de synchronisation, texte de connexion et endpoints OAuth/synchronisation. Les noms d'utilisateur, les mots de passe et les jetons de modèle/MCP ne sont jamais saisis ici.
- **Images locales** : l'hôte valide les logos PNG/JPEG/WebP et les favicons PNG/ICO/SVG statique, les stocke par adressage de contenu dans le répertoire de données du plugin, et la configuration ne conserve que des références gérées ou des URL HTTPS.
- **Documentation publique d'intégration** : une URL publique « Documentation d'intégration serveur » avec des actions de copie et d'ouverture. Ce document renvoie au contrat complet et à OpenAPI ; la page ne copie pas le corps du prompt ni les chemins relatifs locaux.
- **Thème, langue et animations** : suit le thème et la locale DSH, prend en charge 19 langues (dont l'arabe RTL) et la préférence de réduction des animations.
- **Soutenir le projet** : une entrée en pied de page affiche la version, la page du projet, le paquet npm, le groupe QQ et les QR codes de don.

## Deux sources de configuration

- **Configuration du serveur** s'applique lorsque `serviceUrl` n'est pas vide. Le plugin valide la version du contrat de bootstrap, les champs, les origines des URL et la liste blanche des endpoints, et affiche un résumé avant d'écrire la configuration.
- **Configuration manuelle** s'applique lorsque `serviceUrl` est vide. Les paramètres de marque et d'interface peuvent être enregistrés seuls ; la connexion n'est activée que lorsque tous les endpoints de connexion et de synchronisation sont présents.
- Les sources ne sont jamais fusionnées. Changer de source efface l'ancien cache, les images gérées ou l'ancien état de session ; l'enregistrement passe par le `configEditor` de DSH.

## Ressources pour le développement serveur

La section « Documentation d'intégration serveur » affiche une URL de guide public versionnée. Copiez-la dans un agent serveur ; n'envoyez pas de chemins situés dans le répertoire d'installation du plugin. Le guide pointe vers les documents de contrat et OpenAPI de la même version de release.

## Langue et thème

Locales prises en charge : `zh`, `zh-Hant`, `en`, `ar`, `de`, `es`, `fr`, `hi`, `id`, `it`, `ja`, `ko`, `nl`, `pl`, `pt`, `ru`, `th`, `tr`, `vi`. Certaines locales sont intégrées à DSH et les autres sont fournies par les packs de langue DSH ; le plugin enregistre chaque dictionnaire. Il ne dispose pas de son propre sélecteur de thème ou de langue.

## Périmètre actuel (0.1.x)

Cette version implémente le centre de configuration, la validation et l'aperçu du bootstrap serveur, la configuration manuelle, les images locales, l'URL publique de la documentation, l'entrée de soutien et l'interface en 19 langues. **Pas encore implémenté** : connexion OAuth + PKCE et identifiants, synchronisation des entitlements, routage des modèles, montage MCP, livraison des skills, application de la visibilité de l'interface de compte. Les versions ultérieures consommeront la même configuration pour ces capacités. La marque de l'interface principale de DSH est désormais appliquée : le logo et le nom de la barre latérale ainsi que le symbole du nouvel écran de session suivent la configuration active ; supprimer la configuration restaure la marque officielle de DSH.

## Données et autorisations

- La configuration réside dans le profil DSH actuel et est écrite via `configEditor`.
- Les images locales et le cache de bootstrap se trouvent dans le répertoire de données du plugin et sont servis via des routes de boucle locale authentifiées avec protection Host/Origin des requêtes.
- Cette version ne demande ni ne stocke de jetons d'employés ni d'identifiants de modèle/MCP.

## Licence

MIT
