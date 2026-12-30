---
name: aurelius-postmortem
description: Capitaliser après un incident de production ou un bug récurrent en transformant la leçon en garde-fou exécutable (test, linter, script CI) ou en invariant dans specs/domains/, sans gonfler AGENTS.md.
---

# Aurelius Post-Mortem (Capitalisation en Garde-Fou)

## Objectif
S'assurer qu'une classe d'erreur survenue en production ne puisse plus se reproduire mécaniquement, sans empiler de paragraphes de prose dans `AGENTS.md`.

## Procédure
1. **Analyser factuellement en 4 points** :
   - **Cause racine exacte** (pas seulement le symptôme).
   - **Angle mort de vérification** : pourquoi les tests, linters ou revue existants ont laissé passer le bug ?
   - **Audit transverse (DRY)** : rechercher dans toute la codebase les autres endroits présentant le même pattern fragile.
   - **Garde-fou durable** : choisir le niveau de verrou le plus déterministe possible.
2. **Hiérarchie stricte de capitalisation (du plus fiable au moins fiable)** :
   1. **Garde-fou mécanique & primitive unique** : test de non-régression réaliste (unit/int/E2E), primitive centralisée, règle de linter, typage strict, script de contrôle dans `scripts/guardrails/` exécuté en CI (et mettre à jour `specs/architecture.md` + `specs/adr/` si une nouvelle primitive, un garde-fou ou un choix d'architecture durable est introduit).
   2. **Invariant métier dans `specs/domains/<domaine>.md`** (si le bug vient d'une règle métier ou d'un flux silencieux non documenté).
   3. **Piège court dans `AGENTS.md` (§5, 1 ligne max)** — *en dernier recours uniquement*, si non automatisable et en respectant le plafond de 10 puces / 120 lignes. *(Retirer de §5 tout ancien piège désormais couvert par le nouveau garde-fou.)*
3. **Vérifier le budget** : exécuter `node scripts/guardrails/check-agents-md-budget.mjs`.

## Règles
- Un hotfix sans test de non-régression reproduisant d'abord l'échec est incomplet.
- Si le garde-fou à construire dépasse le périmètre urgent du hotfix, ouvrir immédiatement une issue dédiée liée au hotfix.
