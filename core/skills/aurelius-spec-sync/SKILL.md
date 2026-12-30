---
name: aurelius-spec-sync
description: Synchroniser la vérité vivante dans specs/ (domains/, architecture.md, context-map.md, vision.md, adr/) et nettoyer AGENTS.md §5 après une implémentation ou une revue afin d'éviter la dérive métier et architecturale.
---

# Aurelius Spec Sync (Synchronisation des Specs Vivantes)

## Quand l'utiliser
À l'étape 5 du workflow, avant ouverture ou merge d'une Pull Request, dès qu'un changement modifie une règle métier, un flux utilisateur/silencieux, un schéma de données, des permissions ou la structure d'un domaine.

## Procédure
1. **Inspecter le diff réel** (`git diff` contre la branche de base) et identifier les domaines impactés via `specs/context-map.md`.
2. **Mettre à jour `specs/domains/<domaine>.md`** (ou le créer depuis le modèle s'il n'existe pas encore en brownfield) :
   - Appliquer le delta (`ADDED / MODIFIED / REMOVED`) sur les invariants métier, les points d'entrée (y compris flux silencieux), les états d'erreur et les règles de sécurité.
   - Supprimer toute règle devenue obsolète (ne jamais empiler d'historique contradictoire).
3. **Mettre à jour `specs/architecture.md`** si le diff ajoute, modifie ou supprime une frontière de confiance, une donnée sensible, une dépendance externe, une primitive centralisée ou un garde-fou statique (remplacer l'existant, garder < 80 lignes).
4. **Mettre à jour `specs/context-map.md`** si un nouveau module, domaine, point d'entrée critique ou dossier de tests clé est apparu (et `specs/vision.md` uniquement en cas d'évolution majeure du périmètre produit).
5. **Créer un ADR (`specs/adr/ADR-NNN-<slug>.md`)** uniquement si le changement acte un choix d'architecture durable (nouvelle dépendance structurante, pattern de données, compromis sécurité/perf).
6. **Nettoyer `AGENTS.md` (§5) & clôturer en mode `local`** : retirer de `AGENTS.md §5` tout piège devenu obsolète ou désormais automatisé en garde-fou ; si le projet utilise `--tracker local`, déplacer le ticket dans `backlog/DONE/` uniquement après un verdict `PASS` de l'étape 5.
7. **Vérifier les garde-fous** : exécuter `node scripts/guardrails/check-agents-md-budget.mjs` (et `check-specs-sync.mjs` si activé).

## Règles
- `specs/` décrit l'état **actuel et voulu** du système, pas un journal chronologique de tickets.
- Ne jamais gonfler `AGENTS.md` pour documenter un détail de domaine : sa place est dans `specs/domains/<domaine>.md`.
