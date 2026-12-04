<!-- synced-to: ../../PRIVACY.md sha256:71400edf8a84a48899d84be9cd51fdba779933bc6d2be01c45788b15e98c9ff8 -->

> Ce document est la traduction française de [la version anglaise](../../PRIVACY.md), qui fait foi en cas de divergence.

# Politique de confidentialité

[English](../../PRIVACY.md) · [简体中文](../zh-CN/PRIVACY.md) · [日本語](../ja/PRIVACY.md) · [한국어](../ko/PRIVACY.md) · **Français**

## Résumé

**AstraV Gacha ne collecte, ne suit, ne stocke et ne vend aucune donnée personnelle.**

L'application fonctionne entièrement dans votre navigateur sous forme d'application web statique sans compte utilisateur, sans script d'analyse, sans SDK publicitaire et sans télémétrie serveur.

## Données stockées localement sur votre appareil

Pour permettre le jeu hors ligne et conserver votre progression, votre navigateur enregistre les données suivantes uniquement sur votre appareil :

- **IndexedDB (`astrav-gacha`)** : votre collection de cartes, votre inventaire de boosters, vos points de faction, vos succès, votre progression et les sauvegardes locales de secours créées lors d'une importation.
- **`localStorage`** : préférences d'interface telles que la langue sélectionnée (`astrav-gacha.locale`), le thème, le son, le gyroscope et le mode Streamer.
- **Cache Storage (Service Worker)** : fichiers statiques de l'application et shards de contenu téléchargés pour le fonctionnement hors ligne.

Aucune de ces données n'est transmise à un serveur du projet.

## Exportation, importation de sauvegarde et codes cadeaux

- **Migration de sauvegarde** : l'exportation génère une chaîne compressée localement dans votre navigateur ; l'importation lit le texte collé localement sans jamais l'envoyer en ligne.
- **Codes cadeaux et images PNG de partage** : générés entièrement hors ligne sur votre appareil via encodage côté client et rendu Canvas.

## Hébergement statique et requêtes réseau

Lorsque vous chargez le site public (`https://vgacha.tcrn-platform.com/`), votre navigateur effectue des requêtes HTTPS standard pour récupérer les fichiers statiques (HTML, JavaScript, CSS, polices, icônes et fichiers JSON de contenu versionnés). L'hébergeur (Cloudflare) peut traiter des métadonnées réseau standard (comme l'adresse IP et l'horodatage des requêtes) nécessaires à la distribution statique et à la protection contre les abus, conformément à la politique de confidentialité de Cloudflare. AstraV Gacha ne dépose aucun cookie de suivi ni outil analytique.

## Suppression de vos données

Vous pouvez effacer à tout moment toutes les données stockées localement :

1. En supprimant les données et le stockage du site dans les paramètres de votre navigateur, ou
2. En utilisant les options de réinitialisation du cache / stockage PWA de votre navigateur.

## Contact

Pour toute question relative à la confidentialité concernant ce dépôt ou le site public, veuillez utiliser les canaux indiqués dans [`translations/fr/SECURITY.md`](./SECURITY.md).
