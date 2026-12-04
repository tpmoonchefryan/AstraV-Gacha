<!-- synced-to: ../../CONTRIBUTING.md sha256:b7694e43ddbec229f11cce20f18a511e66acaa1b39586c4a41271928fe6295a3 -->

> Ce document est la traduction française de [la version anglaise](../../CONTRIBUTING.md), qui fait foi en cas de divergence.

# Contribuer à AstraV Gacha

[English](../../CONTRIBUTING.md) · [简体中文](../zh-CN/CONTRIBUTING.md) · [日本語](../ja/CONTRIBUTING.md) · [한국어](../ko/CONTRIBUTING.md) · **Français**

Merci pour votre intérêt envers **AstraV Gacha** ! Merci de lire ces directives avant d'ouvrir une issue ou une pull request.

## Code de conduite

Toute participation dans ce dépôt est régie par notre [Code de conduite](./CODE_OF_CONDUCT.md).

## Comment contribuer

- **Corrections de bugs et ergonomie mobile** (Chromium, Safari/WebKit, interactions tactiles, accessibilité)
- **Améliorations du moteur pixel art** (`src/render/pixel-diorama-core.ts`)
- **Localisation de l'interface et de la documentation** (interface en `zh`, `en`, `ja`, `ko` ; documentation racine en `en`, `zh-CN`, `ja`, `ko`, `fr`)
- **Tests et performances** (tests unitaires Vitest et régressions navigateur Playwright)
- **Retours sur le contenu** (fidélité des sprites pixel art, noms ou traductions via le modèle [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml))

## Environnement de développement

1. Forkez ce dépôt et créez une branche à partir de `main`.
2. Assurez-vous de disposer de **Node.js 24.16+** et **pnpm 10.12.1**.
3. Installez les dépendances et lancez le serveur de développement :

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Au premier lancement, `pnpm dev` télécharge et vérifie automatiquement l'archive publique de contenu d'exécution épinglée dans `release/content.lock.json`.

## Vérifications avant une Pull Request

Exécutez toutes les vérifications en local et assurez-vous qu'elles réussissent :

```sh
pnpm run typecheck
pnpm test
pnpm build
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

## Politique de documentation en cinq langues

La documentation racine destinée aux lecteurs (`README`, `CONTRIBUTING`, `CODE_OF_CONDUCT`, `SECURITY`, `PRIVACY` et `ROSTER`) est maintenue en cinq langues :

- L'anglais (`*.md`) constitue la référence officielle.
- Les traductions sont placées dans `translations/zh-CN/`, `translations/ja/`, `translations/ko/` et `translations/fr/` sous les mêmes noms de fichiers, chacune portant en en-tête un commentaire `<!-- synced-to: ../../<FILE> sha256:<HEX> -->` correspondant au fichier anglais.

Lorsque vous modifiez un document racine anglais, mettez à jour les quatre traductions ainsi que leurs empreintes `synced-to` SHA-256 dans la même pull request.

## Contenu, licences et confidentialité

- **Contributions originales uniquement** : ne soumettez jamais d'illustrations tierces protégées par le droit d'auteur, d'œuvres officielles, d'archives web extraites ni de notes de référence privées.
- **Aucune métadonnée sensible** : n'ajoutez pas d'explications de controverses, de données personnelles, de chemins locaux absolus, d'identifiants ni de numéros de suivi internes dans le code, les tests, les données ou les messages de commit.
- **Licences séparées** : en soumettant une pull request, vous acceptez que vos contributions de code source, configuration et documentation soient publiées sous [licence MIT](../../LICENSE), et que toute contribution originale d'actif visuel, audio ou ludique soit publiée sous [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md).

## Processus de Pull Request

1. Concentrez chaque pull request sur un changement clair et unique.
2. Remplissez le modèle de PR et indiquez les vérifications effectuées.
3. Assurez-vous que le workflow GitHub Actions `Verify` passe entièrement.
