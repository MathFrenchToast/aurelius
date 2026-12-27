# Plan d'Implémentation — Aurelius V2

## Phase 0 — Cadrage & Architecture
- [x] Créer la branche `v2` (V1 conservée intacte sur `main`)
- [x] Amender `docs/cadrage-aurelius-v2.md` (vocabulaire étapes + garde-fous, frontière harnais)
- [x] Rédiger `docs/adr.md` (ADR-001 à ADR-005)
- [x] Rédiger `docs/tasks.md`

## Phase 1 — Noyau Portable (`core/`)
- [x] Créer les templates (`core/templates/AGENTS.md.tmpl`, `core/templates/specs/*`, `core/templates/backlog/ticket-template.md`)
- [x] Créer les 5 skills méthodo préfixés (`core/skills/aurelius-{bootstrap,adopt,frame,spec-sync,postmortem}/SKILL.md`)
- [x] Implémenter les garde-fous exécutables portables (`core/guardrails/`) :
  - `check-agents-md-budget.mjs` (< 120 lignes / < 8 Ko)
  - `check-migration-backfill.mjs` (contrôle documentation backfill/compatibilité sur migrations)
  - `check-specs-sync.mjs` (alerte changement structurant sans mise à jour `specs/`)
  - `release-blueprint.sh.tmpl` (squelette exécutable de mise en prod)

## Phase 2 — Packs Stack, Adaptateurs & Automatisation
- [x] Créer les packs optionnels (`packs/ts-node-sql/`, `packs/spa-e2e/`, `packs/iac-gitops/`) en capitalisant les retours terrain du projet pilote
- [x] Créer les adaptateurs minces multi-harnais (`adapters/claude/`, `adapters/codex/`, `adapters/gemini/`)
- [x] Créer les exemples d'automatisation (`automate/ci-guardrails.yml`, `automate/cron-bugfix-example.sh`)

## Phase 3 — Installeur, Nettoyage V1 & Documentation
- [x] Implémenter `init-aurelius.sh` (`--tracker`, `--harnesses`, `--packs`, `--dry-run`, non destructif sur `specs/` et `AGENTS.md`)
- [x] Nettoyer les anciens fichiers V1 sur la branche `v2` (`.gemini/`, `init-or-update-project.sh`, `templates/`, `specs/`, `backlog/`, `devlog/`)
- [x] Mettre à jour `README.md` pour Aurelius V2

## Phase 4 — Vérification & Validation Pilote
- [x] Tester `init-aurelius.sh` en conditions réelles (mode `github`, mode `local`, packs, adaptateurs, mise à jour idempotente)
- [x] Tester chaque script de garde-fou (`check-agents-md-budget.mjs`, `check-migration-backfill.mjs`, `check-specs-sync.mjs`, `release-blueprint.sh.tmpl`) sur cas passants et cas bloquants
- [x] Mener le test A/B en aveugle V1 vs V2 sur un ticket réel du projet pilote et documenter le REX anonymisé (`docs/rex-ab-v1-vs-v2.md`)
- [x] Intégrer les ajustements post-test A/B sans alourdir `AGENTS.md` (`aurelius-review`, `packs/spa-e2e`, `packs/ts-node-sql`, `aurelius-adopt`, hypothèses UX en étape 2, `ADR-002`)
- [ ] Appliquer la V2 révisée et livrer le projet pilote (hors de ce dépôt)
