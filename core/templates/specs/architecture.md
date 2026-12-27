# Architecture — <Nom du Projet>

> Document court et vivant décrivant les frontières techniques, flux de données et standards du dépôt.
> Les décisions « pourquoi X plutôt que Y » vont dans `specs/adr/`.

## 1. Vue d'ensemble & Frontières
- **Apps / Modules :** <API, Web, Workers, Infra...>
- **Stockage & Dépendances externes :** <DB, Cache, Queue, Mailer, Paiement, IdP...>

## 2. Flux de données & Contrats
- **Authentification / Autorisation :** <Modèle de session, tokens, refresh, RBAC/scope>
- **Frontières DTO / Persistance :** <Séparation lecture/écriture, validation d'entrée>

## 3. Standards & Garde-fous techniques
- **Tests :** <Unitaires, intégration DB réelle, E2E boucle fermée>
- **Migrations :** <Stratégie zéro-downtime / Expand & Contract + backfill>
- **Déploiement :** <Blueprint exécutable, sauvegardes, smoke/E2E post-déploiement>
