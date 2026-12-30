---
name: aurelius-bootstrap
description: Initialiser un nouveau projet (greenfield) avec Aurelius V2 : cadrer la vision, l'architecture initiale, les premiers domaines dans specs/ et un AGENTS.md mince (< 120 lignes). Utiliser uniquement lors de la création d'un nouveau dépôt.
---

# Aurelius Bootstrap (Projet Neuf)

## Objectif
Mettre en place une base propre et minimale (`AGENTS.md` + `specs/`) à partir d'une idée produit, sans sur-spécifier.

## Procédure
1. **Clarifier l'essentiel (5–8 questions max)** si des informations manquent :
   - Problème résolu, utilisateurs/rôles, non-objectifs explicites.
   - Stack choisie et contraintes de déploiement/données.
   - Tracker utilisé (`github`, `ado`, `jira` ou `backlog/` local).
2. **Compléter `specs/vision.md`** (1 page max) avec les invariants globaux.
3. **Compléter `specs/architecture.md`** (frontières techniques, frontières de confiance, données sensibles, primitives centralisées, stockage, stratégie de tests et garde-fous) et créer **`specs/adr/ADR-001-<slug>.md`** pour acter les choix structurants initiaux (stack, stockage, hébergement).
4. **Créer les 2 à 4 premiers domaines** dans `specs/domains/<domaine>.md` (à partir du modèle) et les référencer dans `specs/context-map.md`.
5. **Finaliser `AGENTS.md`** en remplissant les commandes exactes de lint, typecheck, tests et garde-fous, et en vérifiant les `specs/packs/` activés s'il y en a.
6. **Vérifier le budget** : exécuter `node scripts/guardrails/check-agents-md-budget.mjs` et s'assurer que `AGENTS.md` reste sous **120 lignes et 8 Ko**.

## Règles
- Ne jamais inventer de fonctionnalités non demandées (YAGNI).
- Ne pas dupliquer `specs/` dans `AGENTS.md` : `AGENTS.md` pointe vers `specs/context-map.md`.
