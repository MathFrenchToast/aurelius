---
name: aurelius-adopt
description: Adopter Aurelius V2 sur un dépôt existant (brownfield) ou migrer depuis Aurelius V1 : auditer la stack, réduire AGENTS.md sous 120 lignes et amorcer specs/context-map.md sans tout réécrire au Jour 0.
---

# Aurelius Adopt (Projet Existant / Migration V1 → V2)

## Objectif
Installer Aurelius V2 sur une codebase existante de façon incrémentale, sans interrompre la livraison.

## Procédure
1. **Auditer le dépôt existant** :
   - Identifier les commandes réelles de lint, typecheck, tests unitaires, tests E2E et build (`package.json`, `Makefile`, CI).
   - Recenser les fichiers d'instructions existants (`AGENTS.md`, `CLAUDE.md`, `.gemini/gemini.md`, etc.) et les dossiers de specs/docs déjà présents.
   - Repérer les 3 à 6 domaines métier principaux du code.
2. **Consolider un `AGENTS.md` mince (< 120 lignes / < 8 Ko)** :
   - Extraire uniquement : stack, commandes de vérité, workflow en 5 étapes, frontières non-négociables, au maximum 10 pièges réels non inférables, et l'index `specs/context-map.md`.
   - Déplacer toute prose longue (règles post-mortem, guides de tests détaillés) vers des garde-fous exécutables, des packs ou `specs/domains/`.
   - Remplacer les doublons (`CLAUDE.md`) par un adaptateur d'une ligne (`@AGENTS.md`) si utilisé.
   - En migration V1 → V2 : retirer les personas simulés et commandes figées V1 (`.agents/skills/{architect,designer,developer,product-manager,product-owner,reviewer,technical-writer}`, `.gemini/agents/`, `.gemini/commands/aurelius/`) tout en conservant les skills métier propres au projet, les policies/hooks utiles et les specs historiques.
   - Si `.gemini/settings.json` existe déjà, s'assurer qu'il déclare `"context": { "fileName": ["AGENTS.md"] }`.
3. **Amorcer `specs/` sans surcharge** :
   - Remplir `specs/context-map.md` avec les domaines majeurs et leurs chemins code/tests réels.
   - Créer `specs/vision.md` et `specs/architecture.md` courts (en recensant les frontières de confiance, données sensibles, primitives centralisées et `specs/adr/` ou `specs/packs/` pertinents).
   - Ne créer les `specs/domains/<domaine>.md` que pour les 1–2 domaines prioritaires : les autres s'enrichiront au fil des tickets.
4. **Activer les garde-fous** :
   - Exécuter `node scripts/guardrails/check-agents-md-budget.mjs`.
   - Brancher les garde-fous retenus dans la CI du dépôt (dont un scan statique de sécurité sur toute la codebase et un audit approfondi en porte pré-release). En GitFlow brownfield, configurer `check-migration-backfill.mjs` avec `--since <YYYYMMDD>` (date d'adoption) ou `--ignore-file` pour ne jamais modifier une migration déjà appliquée.
   - Si le dépôt dispose d'un runbook de déploiement critique, instancier `scripts/guardrails/release-blueprint.sh.tmpl` en script exécutable réel du projet (ou ouvrir immédiatement l'issue dédiée) au lieu de laisser un squelette inactif.

## Règles
- Ne jamais supprimer de code applicatif ni modifier le comportement runtime lors de l'adoption.
- Ne pas tout documenter au Jour 0 : privilégier l'enrichissement progressif à chaque ticket touché.
