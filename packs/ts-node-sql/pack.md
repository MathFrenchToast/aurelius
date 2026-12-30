# Pack Stack : TypeScript / Node / SQL (API & Migrations)

> Référence chargée à la demande pour les projets API Node/TypeScript + SQL/ORM.
> Pièges réels capitalisés en production — pas un cours de développement générique.

## 1. Migrations SQL & Données Existantes
- **Pattern Expand & Contract obligatoire** : jamais de `DROP COLUMN`, `RENAME` ou `ADD COLUMN ... NOT NULL` sans valeur par défaut en une seule étape.
- **Backfill explicite** : toute nouvelle colonne/table utilisée par des comptes déjà en production doit documenter sa stratégie dans la migration (`-- backfill: ...`), contrôlée par `scripts/guardrails/check-migration-backfill.mjs`.
- **Unicité sur champs optionnels** : tester plusieurs créations consécutives sans le champ contre une vraie base (attention aux chaînes vides `''` vs `NULL` et aux index uniques partiels).
- **Seeds & scripts de déduplication** : identifier chaque enregistrement par sa vraie clé métier unique (jamais uniquement par un type ou une catégorie partagée) et tester contre la vraie base que tous les éléments attendus sont présents après exécution (y compris en relançant le script deux fois).
- **Exemples nommés du ticket = assertions réelles** : si un ticket cite explicitement des cas concrets (paliers, règles ou scénarios nommés), vérifier chacun d'eux explicitement dans un test backend/intégration contre la vraie base plutôt qu'avec un simple compteur générique ou un mock.

## 2. Frontières DTO, Validation Runtime & Projections SQL
- **Validation runtime obligatoire (types TS effacés à l'exécution)** : ne jamais typer une entrée HTTP/RPC avec un type TypeScript inline `{ ... }`, `any` ou un objet libre `Record<string, unknown>` en écriture — utiliser un schéma/DTO validé au runtime (liste blanche stricte).
- **Séparation `GET` vs `PATCH`/`PUT`** : ne jamais cloner un objet retourné par `GET` pour le renvoyer tel quel en écriture ; construire une liste blanche explicite des champs mutables et bannir `any` sur les callbacks de sauvegarde et mutations.
- **Projections explicites & bombes à retardement** : bannir `include: { ...: true }` et les spreads `{ ...entity }` sur tout modèle contenant (ou susceptible de contenir) des secrets, jetons ou PII ; utiliser un `select` / DTO de sortie en liste blanche et **auditer tous les lecteurs existants d'un modèle dès qu'une colonne ou clé JSON sensible y est ajoutée**.
- **Pagination serveur bornée** : toute requête de liste (`findMany` / `SELECT`) exposée à un appelant impose une limite serveur bornée (`take`/`LIMIT` par défaut et plafond max).

## 3. Défense en Profondeur, Concurrence & Sinks
- **Transitions critiques en liste blanche & atomiques** : vérifier l'état attendu par liste blanche positive (ex. `status === SUCCEEDED`, jamais par exclusion de quelques statuts d'échec) et effectuer les mutations sensibles (solde, quota, statut) via `UPDATE ... WHERE <état attendu>` en contrôlant le nombre de lignes modifiées (anti-TOCTOU / race condition).
- **Contrôles d'accès & webhooks *fail-closed*** : toute garde ou vérification de signature/secret échoue fermée sur **toute** erreur (y compris configuration ou clé manquante, jamais en testant un seul message d'erreur) ; vérification en temps constant (`timingSafeEqual`) et aucune clé de repli codée en dur.
- **Distinction Transactionnel vs Reporting/Finance** : les filtres d'activité (`isActive = true`) s'appliquent aux écrans/mutations opérationnels, jamais aux statistiques, historiques ou comptabilité.
- **Encapsulation unique des sinks** : centraliser dans un helper unique audité tout appel HTTP sortant vers URL externe (allowlist, résolution DNS/IP non privées, `redirect: 'error'`), tout accès fichier par clé (`path.resolve` confiné sous la racine), toute validation d'upload (*magic bytes* + extension dérivée côté serveur) et tout rendu HTML serveur (échappement strict).
- **Parité Mock = Production** : dans les adaptateurs tiers, exécuter toutes les validations de contrat *avant* le court-circuit du mode mock.
