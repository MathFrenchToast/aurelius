# Architecture — <Nom du Projet>

> Document court et vivant (< 80 lignes) décrivant l'état **actuel** des frontières techniques, flux de données et standards du dépôt. Remplacer ou supprimer ce qui évolue ; les décisions « pourquoi X plutôt que Y » vont dans `specs/adr/`.

## 1. Vue d'ensemble & Frontières
- **Apps / Modules :** <API, Web, Workers, Infra...>
- **Stockage & Dépendances externes :** <DB, Cache, Queue, Mailer, Paiement, IdP...>

## 2. Flux de données, Frontières & Contrats
- **Frontières de confiance & accès :** <Points d'entrée externes, modèle d'auth/isolation si applicable, règles *fail-closed* par défaut>
- **Données sensibles & contrats I/O :** <Secrets, jetons, PII ou données critiques ; validation runtime en entrée, projection minimale en sortie>
- **Primitives centralisées :** <Helpers uniques à réutiliser pour les opérations sensibles : appels réseau, fichiers, rendu, transitions critiques>

## 3. Standards & Garde-fous techniques
- **Tests :** <Unitaires, intégration DB réelle, E2E boucle fermée>
- **Migrations :** <Stratégie zéro-downtime / Expand & Contract + backfill>
- **Garde-fous statiques & audit :** <Scan statique codebase complète en CI + audit sécurité approfondi en pré-release>
- **Déploiement :** <Blueprint exécutable, sauvegardes, smoke/E2E post-déploiement>
