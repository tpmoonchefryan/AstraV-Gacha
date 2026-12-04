<!-- synced-to: ../../README.md sha256:8ef9cd7be667c46ffdd95f5ee9f614314fb5b8f4b3e90f52e1187f52042f7ffa -->

> Ce document est la traduction française de [la version anglaise](../../README.md), qui fait foi en cas de divergence.

<div align="center">

<img src="../../public/icons/brand-mark.svg" width="88" alt="Emblème AstraV Gacha">

# AstraV Gacha

**Jeu web open source, conçu d'abord pour mobile, de gacha pixel art et de collection de cartes VTuber**

[English](../../README.md) · [简体中文](../zh-CN/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · **Français**

[![Licence Code : MIT](https://img.shields.io/badge/code-MIT-3DA639?style=flat-square)](../../LICENSE)
[![Licence Assets : CC BY-NC-SA 4.0](https://img.shields.io/badge/assets-CC%20BY--NC--SA%204.0-EF9421?style=flat-square)](../../LICENSE-ASSETS.md)
[![Jouer en ligne](https://img.shields.io/badge/play-vgacha.tcrn--platform.com-0b6b65?style=flat-square)](https://vgacha.tcrn-platform.com/)
[![CI](https://img.shields.io/github/actions/workflow/status/tpmoonchefryan/AstraV-Gacha/verify.yml?style=flat-square&label=verify)](https://github.com/tpmoonchefryan/AstraV-Gacha/actions/workflows/verify.yml)

[Jouer en ligne](https://vgacha.tcrn-platform.com/) · [Captures d'écran](#screenshots) · [Comment jouer](#how-to-play) · [Liste des VTubers](./ROSTER.md) · [Développement local](#local-development) · [Auto-hébergement](#self-hosting) · [Licence](#license)

</div>

---

## Présentation

**AstraV Gacha** est une application web gratuite, à but non lucratif et pensée d'abord pour mobile, de gacha pixel art et de collection de cartes VTuber, entièrement développée par des LLM dans le cadre [Einzbern](https://github.com/tpmoonchefryan/einzbern) + [Mana Orchestrate](https://github.com/tpmoonchefryan/mana-orchestrate).

Conçue avec React, TypeScript, Vite, HTML5 Canvas et Web Audio, elle s'exécute intégralement dans le navigateur sous forme de PWA statique utilisable hors ligne. Toute la progression, la collection et les préférences restent sur votre appareil — sans compte, sans monétisation et sans télémétrie.

| Effectif | Tenues | Factions | Langues du jeu | Architecture |
| :---: | :---: | :---: | :---: | :---: |
| `649` VTubers | `1 652` tenues | `5` factions | `zh · en · ja · ko` | `PWA 100 % côté client` |

> [!IMPORTANT]
> **Projet fan non officiel et à but non lucratif.** AstraV Gacha n'est affilié, sponsorisé ni approuvé par aucun talent VTuber, aucune agence ni aucune plateforme. Tous les noms de personnages, noms de groupes et marques appartiennent à leurs titulaires respectifs. Le code source, les sprites pixel art, les icônes, les effets sonores synthétisés et les textes du jeu de ce dépôt sont des créations originales du projet.

---

<a id="screenshots"></a>

## Captures d'écran

| Studio de tirage (Booster métallisé) | Révélation de carte (Diorama pixel UR) |
| :---: | :---: |
| <img src="../../screenshots/draw-studio.png" width="460" alt="Studio de tirage AstraV Gacha"> | <img src="../../screenshots/card-reveal.png" width="460" alt="Révélation de carte UR AstraV Gacha"> |
| **Collection (Par VTuber / Toutes les cartes)** | **Boutique (Marché gratuit 15 min & Points de faction)** |
| <img src="../../screenshots/collection.png" width="460" alt="Collection AstraV Gacha"> | <img src="../../screenshots/shop.png" width="460" alt="Boutique AstraV Gacha"> |

---

<a id="how-to-play"></a>

## Comment jouer

1. **Récupérer des boosters gratuits**
   - **Ravitaillement minuté** : génère des boosters gratuits toutes les **5 minutes** (cumulables jusqu'à **30 boosters**).
   - **Marché gratuit 15 minutes** : renouvelle **6 emplacements gratuits aléatoires** toutes les **15 minutes** (rangs Base, Avancé et Rare, couvrant factions, branches et catalogue complet).
2. **Déchirer les boosters et examiner vos cartes**
   - Sélectionnez un booster dans **Draw**, appliquez un filtre de genre si souhaité, puis ouvrez **1×** ou **10×**.
   - Glissez ou appuyez pour déchirer l'emballage, retournez les cartes avec inclinaison 3D (ou parallaxe gyroscopique optionnelle sur mobile) et profitez des effets visuels et sonores Web Audio propres à chaque rareté (`N` / `R` / `SR` / `SSR` / `UR`).
   - Chaque carte rend en temps réel un diorama pixel 48×48 avec variantes de tenues (70 % de chance de tenue alternative à partir de SR), âge et période de début, activité, décor, radar à 6 statistiques, souhait à la première personne et talents tirés au sort.
3. **Accumuler des points de faction et cibler votre Oshi**
   - Chaque carte tirée attribue de l'**XP** et des **points de faction** (`N : 1`, `R : 2`, `SR : 4`, `SSR : 8`, `UR : 16`) au portefeuille correspondant.
   - Dépensez vos points dans **Shop** pour obtenir des boosters **Faction**, **Branche** ou **Oshi Pick** (jusqu'au rang **Spécial**, avec achat en quantité), ou échangez des points à **2 pour 1** entre deux factions.
   - Les succès dans **Trophies** accordent automatiquement de l'XP ; chaque montée de niveau offre des boosters bonus et augmente progressivement votre bonus de chance **SR / SSR / UR**.
4. **Collectionner, partager et jouer hors ligne**
   - Parcourez votre **Collection** regroupée **par VTuber** ou **toutes les cartes** (20 éléments par page), recherchez dans les 4 langues du jeu, ajoutez des favoris, exportez des cartes PNG haute résolution ou générez des **codes cadeaux** compacts à partager avec vos amis.
   - Activez le **Mode Streamer** dans **Profile** lors de vos diffusions, exportez/importez des sauvegardes compressées entre appareils ou téléchargez tous les packs pour jouer entièrement hors ligne.

---

## Liste des VTubers inclus

AstraV Gacha réunit **649 VTubers** et **1 652 tenues** répartis dans cinq factions principales :

| Faction | VTubers | Tenues |
| --- | ---: | ---: |
| NIJISANJI (NIJISANJI / VirtuaReal) | 431 | 932 |
| hololive production | 120 | 414 |
| VSPO! | 37 | 129 |
| psplive | 39 | 104 |
| Stardust | 22 | 73 |

Consultez la liste complète par faction — incluant les mentions de visibilité en mode Streamer — dans [**translations/fr/ROSTER.md**](./ROSTER.md).

---

<a id="local-development"></a>

## Développement local

### Prérequis

- **Node.js** `24.16+`
- **pnpm** `10.12.1`

### Lancer en local

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Lors du premier lancement de `pnpm dev`, `pnpm test` ou `pnpm build`, le script télécharge automatiquement l'archive publique de contenu d'exécution épinglée dans [`release/content.lock.json`](../../release/content.lock.json), vérifie son empreinte SHA-256, puis réutilise le cache local.

En environnement hors ligne, définissez `ASTRAV_CONTENT_ARCHIVE` vers une copie locale de `runtime-content.json.gz` :

```sh
ASTRAV_CONTENT_ARCHIVE=/path/to/runtime-content.json.gz pnpm build
```

### Vérification et tests

```sh
# Vérification des types TypeScript
pnpm run typecheck

# Tests unitaires (Vitest)
pnpm test

# Build de production et manifeste Service Worker
pnpm build

# Tests de régression mobile et multi-navigateurs (Playwright : Chromium + WebKit)
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

---

<a id="self-hosting"></a>

## Auto-hébergement

`pnpm build` génère un site statique autonome dans `dist/`, déployable sur Cloudflare Workers / Pages, Nginx, Caddy ou tout hébergeur statique.

### Docker (Nginx)

Utilisez [`deploy/Dockerfile`](../../deploy/Dockerfile) et [`deploy/nginx.conf`](../../deploy/nginx.conf) fournis :

```sh
pnpm build
docker build -f deploy/Dockerfile -t astrav-gacha .
docker run --rm -p 8080:80 astrav-gacha
```

En-têtes de cache recommandés (configurés dans [`public/_headers`](../../public/_headers) et [`deploy/nginx.conf`](../../deploy/nginx.conf)) :

- `/assets/*` et `/content/v*/**` : `public, max-age=31536000, immutable`
- `/index.html`, `/sw.js`, `/sw-manifest.json`, `/manifest.webmanifest`, `/content/index.json` : `no-cache, must-revalidate`

---

## Structure du projet

```text
.
├── public/           # Manifeste PWA, icônes, Service Worker, en-têtes/redirections statiques
├── screenshots/      # Captures d'écran de l'application
├── src/
│   ├── audio/        # Synthétiseur d'effets sonores procédural Web Audio
│   ├── components/   # Cartes, boosters, dialogues et export d'images de partage
│   ├── engine/       # Probabilités, économie, succès, filtres, codecs de sauvegarde/cadeaux
│   ├── i18n/         # Dictionnaires UI en 4 langues et résolution des noms
│   ├── lib/          # Chargeur à la demande des shards versionnés et types de contenu
│   ├── pages/        # Vues Draw, Shop, Collection, Trophies et Profile
│   ├── render/       # Moteur de diorama pixel 48×48, mise en page et export PNG
│   ├── shell/        # Coque applicative, thème, audio et gyroscope
│   └── styles/       # Feuilles de style
├── scripts/          # Téléchargement/vérification du contenu, manifeste SW et lanceur de tests
├── release/          # Fichier de verrouillage de contenu et préparation Cloudflare Worker
├── tests/            # Suite de régression Playwright (Chromium / WebKit)
├── translations/     # Traductions de la documentation racine (zh-CN, ja, ko, fr)
└── deploy/           # Configuration générique Docker + Nginx
```

---

## Confidentialité et documentation communautaire

AstraV Gacha conserve toutes les données de sauvegarde localement dans votre navigateur (`localStorage`, IndexedDB et Cache Storage) et ne transmet aucune donnée personnelle à un serveur.

- [Liste des VTubers (`translations/fr/ROSTER.md`)](./ROSTER.md)
- [Guide de contribution (`translations/fr/CONTRIBUTING.md`)](./CONTRIBUTING.md)
- [Code de conduite (`translations/fr/CODE_OF_CONDUCT.md`)](./CODE_OF_CONDUCT.md)
- [Sécurité et contact ayants droit (`translations/fr/SECURITY.md`)](./SECURITY.md)
- [Politique de confidentialité (`translations/fr/PRIVACY.md`)](./PRIVACY.md)
- [Journal des modifications (`CHANGELOG.md`)](../../CHANGELOG.md)

---

<a id="license"></a>

## Licence

Le code et les ressources font l'objet de licences distinctes :

- **Code source, configuration et documentation** : [Licence MIT](../../LICENSE)
- **Ressources visuelles, audio et contenus de jeu originaux créés pour le projet** : [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md)
- **Mentions tierces et limites de propriété intellectuelle** : [`NOTICE`](../../NOTICE) · [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)
