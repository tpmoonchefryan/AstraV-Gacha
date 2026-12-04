<!-- synced-to: ../../SECURITY.md sha256:c93c9b9ff465723b40b9d5055a61de9032dc3222ab25022f27ac09b017a2ba4c -->

> Ce document est la traduction française de [la version anglaise](../../SECURITY.md), qui fait foi en cas de divergence.

# Politique de sécurité et contact ayants droit

[English](../../SECURITY.md) · [简体中文](../zh-CN/SECURITY.md) · [日本語](../ja/SECURITY.md) · [한국어](../ko/SECURITY.md) · **Français**

## Architecture de sécurité

AstraV Gacha est une Progressive Web App (PWA) statique entièrement exécutée côté client :

- Il n'existe **aucune base de données serveur**, **aucun système de compte utilisateur** et **aucun stockage serveur** des données des joueurs.
- Les sauvegardes, favoris et préférences restent strictement dans le navigateur de l'utilisateur (`localStorage`, IndexedDB et Cache Storage).
- Les packs de contenu d'exécution sont vérifiés par empreinte SHA-256 épinglée dans `release/content.lock.json` et `public/content/index.json`.

Domaines de sécurité pertinents pour ce projet :

- Failles XSS ou traitement non sécurisé des sauvegardes importées / codes cadeaux
- Empoisonnement du cache du Service Worker ou contournement des contrôles d'intégrité
- Vulnérabilités de build, de dépendances ou de chaîne logistique CI/CD

## Versions prises en charge

Les correctifs de sécurité sont appliqués à la dernière version sur la branche `main`.

| Version | Prise en charge |
| --- | --- |
| Dernière version (`main`) | Oui |
| Anciennes versions | Non |

## Signaler une vulnérabilité

**Merci de ne pas signaler de vulnérabilité de sécurité dans une issue GitHub publique.**

Veuillez utiliser la fonction **Private Vulnerability Reporting** de GitHub dans l'onglet **Security** du dépôt (`Security → Advisories → Report a vulnerability`).

Merci d'inclure :

- Une description claire de la vulnérabilité et de son impact potentiel
- Les étapes minimales de reproduction ou une preuve de concept
- La version du navigateur ou de l'environnement si pertinent

Les mainteneurs visent un accusé de réception sous **7 jours** et coordonnent la publication une fois le correctif vérifié.

## Demandes des ayants droit et retrait de contenu

Si vous êtes un talent VTuber, un représentant d'agence ou un ayant droit et souhaitez signaler une préoccupation concernant un nom, un sprite ou un texte présent dans AstraV Gacha, veuillez nous contacter via le canal privé GitHub **Security Advisory** du dépôt ou ouvrir une demande via le modèle [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml). Les demandes légitimes sont traitées en priorité et sans délai.
