# Architecture Decision Records — Aurelius V2

Ce document trace les décisions structurantes prises pour Aurelius V2 (branche `v2`).

---

## ADR-001 — Vocabulaire simple : workflow en étapes et garde-fous

- **Statut :** Accepté
- **Contexte :** Une terminologie trop abstraite (*Portes / Gates*, *Sensors*, *Usine Logicielle*) alourdit inutilement la compréhension quotidienne de la méthode.
- **Décision :** Utiliser un vocabulaire d'ingénierie direct et intemporel :
  - un **workflow en 5 étapes** : `Cadrer` → `Préparer (Ready)` → `Implémenter` → `Vérifier` → `Relire & synchroniser` ;
  - des **garde-fous** (locaux et CI) pour désigner tous les contrôles déterministes exécutables (scripts, linters, typecheck, tests, blueprint de release).
- **Conséquences :** Documentation, `AGENTS.md` et skills immédiatement compréhensibles par un développeur comme par tout LLM, sans jargon méthodologique.

---

## ADR-002 — Frontière nette avec les harnais : zéro skill générique de codage

- **Statut :** Accepté
- **Contexte :** Les harnais modernes (Claude Code, Antigravity CLI, Codex CLI, Gemini CLI, Cursor) intègrent déjà des capacités et skills natifs puissants pour explorer, planifier, coder, tester et relire. Multiplier les skills génériques (ex. `tdd-build`, personas rigides V1) crée des doublons et entre en conflit avec l'évolution rapide des harnais.
- **Décision :**
  - **Laisser 100 % du « comment coder » au harnais et au LLM.**
  - Concentrer Aurelius V2 sur ce qu'aucun harnais ne connaît seul : `AGENTS.md` mince (< 120 lignes), mémoire vivante dans `specs/`, et garde-fous exécutables hors harnais.
  - Limiter les skills à **6 opérations méthodo préfixées `aurelius-*`** (`aurelius-bootstrap`, `aurelius-adopt`, `aurelius-frame`, `aurelius-review`, `aurelius-spec-sync`, `aurelius-postmortem`) afin d'éviter toute collision de nom ou de rôle. *(Amendement post-test A/B : ajout de `aurelius-review`, grille méthodologique adverse face au ticket, aux rôles et à `specs/domains/`, portable en contexte vierge / cross-model, distincte d'une skill générique de codage.)*
- **Conséquences :** La méthode vieillit bien avec les progrès des modèles et des harnais, tout en garantissant la rigueur métier et la fiabilité en production.

---

## ADR-003 — `AGENTS.md` mince (< 120 lignes / < 8 Ko) comme source unique + adaptateurs minces

- **Statut :** Accepté
- **Contexte :** En V1 sur notre projet pilote en production, l'empilement des post-mortems dans `AGENTS.md` (> 200 lignes / ~20 Ko) a provoqué une troncature silencieuse en fin de fichier (masquant le runbook de prod).
- **Décision :**
  - `AGENTS.md` est la **source unique** chargée automatiquement au démarrage de session, plafonnée strictement à **120 lignes et 8 Ko** (contrôlé par `scripts/guardrails/check-agents-md-budget.mjs` en local et en CI).
  - Il embarque le résumé du workflow (~20 lignes), les commandes de vérité, les frontières non-négociables, au maximum 10 pièges réels, et l'index vers `specs/context-map.md`.
  - Les harnais nécessitant un point d'entrée spécifique reçoivent un **adaptateur mince sans duplication** (ex. `CLAUDE.md` contenant `@AGENTS.md`).
- **Conséquences :** Zéro troncature, zéro divergence entre CLI, et coût minimal en tokens à chaque tour.

---

## ADR-004 — Mémoire vivante `specs/` dans Git + tracker de tickets pluggable

- **Statut :** Accepté
- **Contexte :** Les tickets fermés dans un tracker externe (GitHub Issues, Jira, Azure DevOps) ne constituent pas une documentation fiable de l'état courant du produit ; à l'inverse, dupliquer les issues externes dans un `backlog/` Markdown crée une désynchronisation permanente.
- **Décision :**
  - **Vérité vivante toujours dans Git (`specs/`)** : `vision.md`, `context-map.md`, `architecture.md`, `adr/`, `domains/<domaine>.md`, chargés à la demande par domaine (*progressive disclosure*).
  - **Tracker pluggable (`--tracker github|ado|jira|local`)** : le suivi des tickets reste dans l'outil de l'équipe ; le mode `local` conserve le Kanban-as-Code `backlog/{TODO,WIP,DONE}` pour les projets autonomes.
- **Conséquences :** Fin du mode « détective » et de la dérive métier en brownfield, sans double saisie des tickets.

---

## ADR-005 — Distribution versionnée par dépôt & garde-fous hors harnais

- **Statut :** Accepté
- **Contexte :** Les formats de hooks varient selon les CLI et une installation uniquement globale (`~/.agents/`) crée des écarts entre développeurs et entre local et CI.
- **Décision :**
  - Installer et mettre à jour le noyau Aurelius dans chaque dépôt cible via `init-aurelius.sh` (non destructif sur les fichiers déjà personnalisés comme `AGENTS.md` et `specs/`).
  - Placer tous les contrôles bloquants dans des scripts autonomes (`scripts/guardrails/`) appelables identiquement en local, en pre-commit et en CI. Les hooks de harnais restent optionnels et ne font qu'appeler ces mêmes scripts.
- **Conséquences :** Comportement déterministe identique en local, en CI et en mode autonome (cron), quel que soit le harnais utilisé.
