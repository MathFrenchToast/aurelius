# Pack Stack : TypeScript / Node / SQL (API & Migrations)

> Référence chargée à la demande pour les projets API Node/TypeScript + SQL/ORM.
> Pièges réels capitalisés en production — pas un cours de développement générique.

## 1. Migrations SQL & Données Existantes
- **Pattern Expand & Contract obligatoire** : jamais de `DROP COLUMN`, `RENAME` ou `ADD COLUMN ... NOT NULL` sans valeur par défaut en une seule étape.
- **Backfill explicite** : toute nouvelle colonne/table utilisée par des comptes déjà en production doit documenter sa stratégie dans la migration (`-- backfill: ...`), contrôlée par `scripts/guardrails/check-migration-backfill.mjs`.
- **Unicité sur champs optionnels** : tester plusieurs créations consécutives sans le champ contre une vraie base (attention aux chaînes vides `''` vs `NULL` et aux index uniques partiels).
- **Seeds & scripts de déduplication** : identifier chaque enregistrement par sa vraie clé métier unique (jamais uniquement par un type ou une catégorie partagée) et tester contre la vraie base que tous les éléments attendus sont présents après exécution (y compris en relançant le script deux fois).
- **Exemples nommés du ticket = assertions réelles** : si un ticket cite explicitement des cas concrets (paliers, règles ou scénarios nommés), vérifier chacun d'eux explicitement dans un test backend/intégration contre la vraie base plutôt qu'avec un simple compteur générique ou un mock.

## 2. Frontières DTO & Typage Strict
- **Séparation `GET` vs `PATCH`/`PUT`** : ne jamais cloner un objet retourné par `GET` pour le renvoyer tel quel en écriture ; construire une liste blanche explicite des champs mutables.
- **Zéro `any` sur les callbacks de sauvegarde et mutations** ; ne jamais élargir un DTO serveur avec des champs en lecture seule pour masquer un payload sale.
- **Zéro secret en DTO** : utiliser des DTOs publics à liste blanche et purger tout champ sensible avant sérialisation de payloads JSON/polymorphes.

## 3. Défense en Profondeur & Parité
- **Double verrou UI + API** : toute règle métier bloquante ou vérification d'ownership (anti-BOLA/IDOR) est appliquée côté serveur.
- **Distinction Transactionnel vs Reporting/Finance** : les filtres `isActive = true` s'appliquent aux écrans/mutations opérationnels, jamais aux statistiques, historiques ou comptabilité.
- **SSO & Webhooks *fail-closed*** : ne jamais lier un compte sur un e-mail non vérifié (`email_verified === true`) ; vérifier signatures/tokens en temps constant (`timingSafeEqual`) ; aucune clé cryptographique de repli en dur.
- **Parité Mock = Production** : dans les adaptateurs tiers, exécuter toutes les validations de contrat *avant* le court-circuit du mode mock.
