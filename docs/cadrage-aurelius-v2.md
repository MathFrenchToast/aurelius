# Document de Cadrage — Aurelius V2 (Workflow Léger, Specs Vivantes & Garde-Fous)

**Statut :** Cadrage validé (branche `v2`) — portabilité multi-harnais / multi-stacks, workflow en étapes & garde-fous exécutables  
**Date :** 2026-12-25  
**Terrain d'expérimentation pilote :** Projet pilote SaaS multi-tenant en production  
**Objectif :** Capitaliser ~6 mois d'exploitation intensive d'Aurelius V1 en production sur un projet pilote réel, confronter nos constats à l'état de l'art 2025–2026 de l'ingénierie agentique, et poser les bases d'une **Aurelius V2** allégée, portable, personnalisable par stack, sans conflit avec les capacités natives des harnais, et appuyée sur des garde-fous réellement exécutables.

---

## 1. Contexte & Genèse de la V2

Aurelius V1 (*SpecMethodDevLite*) a été conçue pour structurer le travail des premiers CLI agentiques (Gemini CLI / Claude Code) autour de :
- **Kanban-as-Code** (`specs/` + `backlog/{TODO,WIP,DONE}`),
- **Multi-personas simulés** (`.gemini/skills/` et `.gemini/agents/` : PM, PO, Architect, Designer, Developer, Reviewer),
- **Orchestration par commandes dédiées** (`/aurelius:bootstrap-specs`, `analyze`, `groom-ticket`, `dev-ticket`, `finalize-ticket`, `hotfix`),
- **Directives transverses globales** (`.gemini/gemini.md` / `AGENTS.md`).

Sur notre **projet pilote** (monorepo TypeScript full-stack multi-apps : API Node/ORM SQL, SPA front, E2E navigateur, déploiement Kubernetes GitOps), Aurelius V1 a prouvé sa valeur sur les fondamentaux (TDD, KISS/YAGNI, séparation specs/code, discipline post-mortem).  
En revanche, l'évolution conjointe des modèles, des harnais modernes (Claude Code, Antigravity CLI, Codex CLI, Gemini CLI, Cursor — avec skills modulaires, délégation en contexte isolé, modes planification/clarification, MCP, hooks) et l'exploitation en production réelle ont révélé **5 frictions structurelles** qu'une simple retouche de la V1 ne peut plus corriger.

---

## 2. Retours d'Expérience Terrain (Projet Pilote — 6 mois d'exploitation V1)

### 2.1. Ce qui a très bien fonctionné (à conserver en V2)
- **Culture TDD & tests en boucle fermée** : passage progressif du test superficiel (`toBeVisible`) aux tests *Read → Mutate → Persist → Re-read*, *Outbox-to-Click*, *Zero Happy-Path Bias*, *Producteur → Consommateur*, et tests par rôle réel (moindre privilège).
- **Post-mortems systématiques sur chaque hotfix** : chaque incident de production a systématiquement produit une règle claire et un test de non-régression durable.
- **Garde-fous déterministes en CI** : ex. script de vérification des migrations zéro-downtime (pattern *Expand & Contract* bloquant en CI sur les PR) et suite E2E *read-only* automatisée post-déploiement en production.
- **Autonomie ciblée sur tâches récurrentes** : mécanisme de réarmement automatique des tâches planifiées de veille/triage après redémarrage de l'environnement local.

### 2.2. Les 5 limites structurelles identifiées

#### Limite 1 — Inflation & troncature silencieuse de `AGENTS.md`
À force d'empiler les retours d'expérience post-mortem (§4.1 à §4.9) et les règles d'exécution dans un unique fichier `AGENTS.md` projet (passé de 35 lignes à > 200 lignes / ~20 Ko), **le harnais tronque automatiquement les derniers kilo-octets** à chaque tour.  
Résultat paradoxal : **la section finale pointant vers le runbook critique de déploiement en production se retrouve dans la zone tronquée !**

#### Limite 2 — Conflit entre orchestration V1 dirigiste et harnais modernes
Aurelius V1 a été conçue avant l'arrivée des primitives natives des CLI modernes :
- Doublon entre `.gemini/agents/*.md`, `.gemini/commands/aurelius/*.toml` et `.agents/skills/*/SKILL.md`.
- Des workflows trop dirigistes (rôles figés, enchaînements `[NEXT_STEP]`, fichiers `backlog/` locaux désynchronisés des GitHub Issues/Projects) entrent en friction avec les primitives natives des harnais modernes (modes planification/interview, délégation en contexte isolé, MCP, hooks) — tout en exigeant de **ne pas recoupler la V2 à un harnais unique**.

#### Limite 3 — Angle mort de l'étape `Préparer (Ready)` & biais « Just Build It » (Cas d'école : suivi de dernière connexion)
- Un ticket mineur (*afficher la date de dernière connexion des utilisateurs*) a été livré dans une PR groupée d'évolutions mineures sans passer par une vraie étape de préparation (`Ready`).
- L'agent a implémenté la mise à jour du champ d'horodatage uniquement sur le flux interactif de connexion (`login`), en oubliant **deux évidences métier** :
  1. **Les flux silencieux** : la majorité des utilisateurs actifs restent connectés durablement via le renouvellement automatique de session (refresh token) sans repasser par l'écran de connexion.
  2. **Les données existantes (brownfield / backfill)** : l'ensemble des comptes déjà actifs en base avant déploiement n'avaient aucune donnée rétroactive → affichés à tort *« Jamais connecté »* en production.
- **Leçon clé :** Le problème n'était pas un manque de règles dans `AGENTS.md`, mais **l'absence d'une étape systématique de remise en question du ticket (`Préparer / Ready`)** forçant l'agent à vérifier le cycle de vie complet (y compris flux silencieux), les données existantes et les cas aux limites *avant* d'écrire une ligne de code.

#### Limite 4 — L'illusion de garantie d'une procédure uniquement documentaire (Prose vs Blueprint)
Retour d'analyse générique sur les runbooks de mise en production :
- **Ce qui est garanti lorsqu'il existe en CI/CD (mécanique / bloquant)** :
  - Vérification automatisée des migrations zéro-downtime sur chaque PR.
  - Immuabilité des artefacts/images promus et gestion versionnée des releases.
  - Hook de pré-déploiement bloquant le rollout si une migration de schéma échoue.
- **Ce qui reste fragile lorsqu'il n'est que déclaratif (prose Markdown)** :
  - Les étapes manuelles préalables ou postérieures (relevé de baseline, double sauvegarde logique + snapshot volume, validation pré-prod, suite E2E *read-only* post-déploiement, back-merge GitFlow) ne sont pas techniquement garanties par un simple document Markdown.
  - De plus, si la référence au runbook figure en fin d'un `AGENTS.md` tronqué au chargement, une session neuve ne la voit même pas.
- **Principe V2 :** *Une procédure critique qui n'existe qu'en prose dans un `.md` est un vœu pieux.* Pour être garantie, elle doit combiner **3 verrous déterministes** :
  1. **Verrou 1 — Blueprint exécutable unique** (ex. script de release `set -euo pipefail` + skill dédiée) enchaînant de façon atomique : pré-contrôles → baseline → sauvegardes vérifiées (intégrité/checksum + snapshot prêt) → promotion → attente de convergence & parité → smoke/E2E *read-only* post-déploiement.
  2. **Verrou 2 — Garde CI & protections d'environnement (`production`)** : contrôles pré-flight / post-deploy intégrés au pipeline et validation humaine obligatoire (*Required Reviewers*).
  3. **Verrou 3 — Garde-fou local (hook / policy)** : interception optionnelle côté harnais agent des commandes sensibles pour orienter vers le blueprint certifié.

#### Limite 5 — Prose accumulée au lieu de garde-fous automatisés
Beaucoup de nos règles §4.1–§4.9 sont encore des paragraphes de texte confiés à la vigilance du LLM alors qu'une partie peut être déplacée dans des **garde-fous déterministes** (règles de linter interdisant `any` sur les callbacks de sauvegarde ou les `.catch()` silencieux, scripts de contrôle de migrations/backfill, helpers de test E2E imposant l'écouteur HTTP 403/5xx).

---

## 3. État de l'Art & Références Vérifiées (2025–2026)

Nos constats terrain convergent directement avec les standards et retours d'expérience publiés en 2025–2026 par des sources diversifiées :

| Axe | Source / Référence | Enseignement clé pour Aurelius V2 |
| :--- | :--- | :--- |
| **Standard `AGENTS.md`** | [AGENTS.md (Agentic AI Foundation)](https://agents.md) & [ETH Zurich — *Evaluating AGENTS.md* (`arXiv:2602.11988`)](https://arxiv.org/abs/2602.11988) | Garder `AGENTS.md` mince (« README pour machines ») : uniquement les commandes exactes, frontières d'architecture et pièges non inférables. Un contexte verbeux coûte +20 %+ de tokens et peut dégrader le taux de réussite. |
| **Skills modulaires** | [Agent Skills Open Standard (`agentskills.io`)](https://agentskills.io) | Utiliser des packs `SKILL.md` (+ `scripts/` + `references/`) chargés à la demande (*progressive disclosure*) plutôt qu'un fichier monolithique toujours chargé. |
| **Constitution vs Living Specs** | [GitHub Spec Kit (`github/spec-kit`)](https://github.com/github/spec-kit), [Birgitta Böckeler / Thoughtworks (`martinfowler.com`)](https://martinfowler.com) & [OpenSpec (`openspec.dev`)](https://openspec.dev) | Séparer une **`constitution`** stable des **spécifications vivantes ancrées dans le dépôt** (*Spec-Anchored* plutôt que *Spec-First* jetable). Combiner `specs/` découpées par domaine et **Delta Specs** (`ADDED / MODIFIED / REMOVED`) fusionnées à la livraison pour éviter le *context rot*, la perte du « Pourquoi » et l'*architectural drift* en brownfield. |
| **Clarify-First & Anti-Sycophancy** | [Addy Osmani — `interview-me` (`addyosmani/agent-skills`)](https://github.com/addyosmani/agent-skills) ([addyosmani.com](https://addyosmani.com)) & préprints 2025–2026 sur [arXiv](https://arxiv.org) (*Interactive Agents to Overcome Ambiguity in Software Engineering*, *Ask or Assume?*, *ClarifyCodeBench*) | Les agents performants souffrent du biais « Just Build It » et de sycophancy RLHF (*alignment debt*). Parade structurelle : phase explicite de détection d'ambiguïté + *refusal-to-guess* + questions ciblées avant toute édition de code, complétée par un critique découplé. |
| **Blueprints déterministes** | [Stripe — *Minions & Blueprints* (`stripe.dev`)](https://stripe.dev) | Alterner **nœuds agentiques** (raisonnement/code) et **nœuds déterministes** (lint, typecheck, CI, gardes). C'est le système qui encadre l'agent, pas l'inverse. |
| **Compounding Harness Engineering** | [Mitchell Hashimoto — *My AI Adoption Journey* (`mitchellh.com`, fév. 2026)](https://mitchellh.com) | *« Quand un agent fait une erreur, ne corrige pas seulement le code : corrige le harnais »* (tests, linters, scripts, hooks) pour capitaliser la fiabilité dans le temps sans gonfler la prose. |
| **Agentic Engineering** | [Simon Willison — *Agentic Engineering Patterns* (`simonwillison.net`)](https://simonwillison.net) | Distinguer *vibe coding* et *agentic engineering* : la génération de code étant quasi gratuite, le vrai enjeu devient la **maintenabilité, la cohérence codebase, le typage strict et la vérification**. |
| **Design de Harnais** | [Anthropic — *Building Effective Agents* & *Effective Harnesses for Long-Running Agents* (`anthropic.com`)](https://www.anthropic.com) | Privilégier des workflows simples et composables avec des portes de vérification claires plutôt que des graphes multi-agents rigides et sur-spécifiés. |

---

## 4. Architecture Cible — Aurelius V2 (Workflow en Étapes, Specs Vivantes & Garde-Fous)

Aurelius V2 abandonne la logique « gros fichier monolithique + 6 personas simulés rigides » **et refuse également de concurrencer les capacités natives de codage des harnais modernes**. Elle se recentre sur ce qu'aucun harnais ne devinera jamais seul :
1. **La mémoire vivante du projet (`specs/`)**,
2. **Un workflow léger en 5 étapes** inscrit directement dans un `AGENTS.md` mince (< 120 lignes),
3. **Des garde-fous déterministes** (locaux et CI), complétés uniquement par quelques skills méthodo préfixés `aurelius-*` (zéro skill générique de codage).

### 4.0. Invariants de Portabilité & Frontière avec les Harnais

Aurelius V2 fonctionne de façon identique quel que soit le CLI/IDE utilisé par chaque contributeur, y compris en **workflow mixte (*Cross-Harness / Cross-Model*)** : par exemple, développement piloté sur Antigravity CLI ou Codex CLI et revue en contexte vierge exécutée sur **Claude Code** (ex. Claude Opus) ou en CI.

1. **Zéro conflit avec les skills natifs du harnais :** Aurelius ne fournit **aucun skill générique de codage** (pas de `tdd-build`, pas de surcouche qui bride le mode Plan, l'interview native ou les sous-agents du harnais). Le harnais garde 100 % de liberté tactique pour explorer, planifier, coder et débugger. Les rares skills Aurelius sont préfixés `aurelius-*` et réservés aux opérations propres à la méthode (initialisation, cadrage specs, synchronisation specs, post-mortem).
2. **Zéro couplage propriétaire dans le noyau :** aucun fichier canonique (`AGENTS.md`, `.agents/skills/aurelius-*/SKILL.md`, `scripts/guardrails/`) ne référence de commande slash propriétaire, de nom d'outil spécifique à un harnais ni de modèle précis.
3. **Séparation « Standards Ouverts » vs « Adaptateurs Minces » :**
   - **Noyau portable (source unique de vérité versionnée dans le dépôt)** : `AGENTS.md` ([agents.md](https://agents.md/)), `.agents/skills/aurelius-*/SKILL.md` ([agentskills.io](https://agentskills.io/specification)), garde-fous exécutables autonomes (`scripts/guardrails/`), linters, tests et pipelines CI/CD.
   - **Adaptateurs optionnels par harnais (zéro duplication de contenu)** :
     - *Claude Code* : lit `AGENTS.md` en fallback si aucun `CLAUDE.md` n'existe, ou importe `@AGENTS.md` dans un `CLAUDE.md` d'une ligne ([code.claude.com — Memory](https://code.claude.com/docs/en/memory)) ; découvre `.agents/skills/` ; hooks optionnels dans `.claude/settings.json` (`PreToolUse`, exit `2` — [code.claude.com — Hooks](https://code.claude.com/docs/en/hooks)).
     - *Codex CLI* : lit nativement `AGENTS.md` et `.agents/skills/` ([github.com/openai/codex](https://github.com/openai/codex)).
     - *Gemini CLI / Antigravity CLI* : lit `AGENTS.md` (ou configuration contexte dédiée) et `.agents/skills/` ; hooks optionnels dédiés ([geminicli.com — Hooks](https://geminicli.com/docs/hooks/)).
4. **Les verrous obligatoires vivent hors harnais :** les formats de hooks différant d'un CLI à l'autre, **aucune garantie de sécurité ou de qualité ne repose uniquement sur un hook de harnais**. Les garde-fous bloquants sont portés par les scripts locaux (`scripts/guardrails/`), linters/typecheckers, pre-commit, CI/CD et protections d'environnement Git. Un hook d'agent n'est qu'un confort *fail-fast* local appelant le même script agnostique.

### 4.1. Mémoire Vivante : dissocier `specs/` (Vérité) et `backlog` (Tracker Pluggable)

**Interrogation clé soulevée lors de la mise en situation :** si l'on abandonne complètement `specs/` au profit de trackers externes (GitHub Issues/Projects, Azure DevOps, Jira, Linear), on retombe dans les pièges classiques des agents LLM :
- **Mode « détective » & perte du *Pourquoi* :** un ticket fermé dans un outil externe devient un cimetière d'intentions déconnectées du code ; dans une session neuve, l'agent ne distingue plus une règle métier voulue d'un accident historique.
- **Dérive architecturale et métier (*Architectural Drift*) :** une évolution B casse silencieusement un invariant métier introduit par une feature A quelques mois plus tôt.
- **Perte de la chaîne amont & portabilité :** les phases Produit (vision, règles métier), UX (parcours, états d'erreur) et Architecture (ADR) doivent rester versionnées avec le code, sans enfermement dans un outil de ticketing.

**Réponse architecturale V2 — 3 espaces orthogonaux (0 surcharge de contexte) :**

1. **Vérité Vivante dans Git (`specs/` — *Spec-Anchored*, découpée par domaine) :**
   ```text
   specs/
   ├── vision.md              # 1 page : produit, personas, périmètre, non-objectifs
   ├── context-map.md         # Index léger : Domaine métier → spec domaine → code & tests
   ├── architecture.md        # Frontières, flux de données, standards d'architecture
   ├── adr/                   # Décisions d'architecture durables (pourquoi X plutôt que Y)
   └── domains/               # 1 petit fichier par domaine (ex. auth.md, billing.md)
       └── <domaine>.md       # Invariants métier, parcours UX clés, états d'erreur, règles sécu
   ```
   - `AGENTS.md` reste < 120 lignes et pointe uniquement vers `specs/context-map.md`. Sur un ticket donné, l'agent charge **uniquement** le fichier `specs/domains/<domaine>.md` concerné (*progressive disclosure*).
   - En brownfield, pas besoin de tout documenter au Jour 0 : chaque domaine s'enrichit au fil des tickets touchés.
2. **Pont *Delta Spec → Living Spec* :** à l'étape `Préparer (Ready)`, tout changement structurant confronte le ticket à `specs/domains/<domaine>.md` via un court delta (`ADDED / MODIFIED / REMOVED` + critères *Given/When/Then*). À l'étape `Relire & synchroniser`, ce delta est fusionné dans la spec vivante (ou un nouvel ADR).
3. **Tracker de Travail pluggable (`--tracker`) :** le flux des tickets (statuts, priorités, assignation) devient un connecteur interchangeable :
   - **Externe :** GitHub Issues/Projects (`github`), Azure DevOps (`ado`), Jira/Linear (`jira`).
   - **Local autonome (`local`) :** conservation intégrale du Kanban-as-Code **`backlog/{TODO,WIP,DONE}`** en Markdown pour les projets autonomes, hors-ligne ou sans tracker externe.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ NIVEAU 1 : AGENTS.md MINCE (< 120 lignes / < 8 Ko)                      │
│  Chargé automatiquement par tout harnais (+ shims ex. CLAUDE.md)        │
│  • Stack, commandes de vérité, frontières & GitFlow, ≤ 10 pièges réels  │
│  • Workflow en 5 étapes (~20 lignes) + index vers specs/context-map.md  │
├─────────────────────────────────────────────────────────────────────────┤
│ NIVEAU 2 : VÉRITÉ VIVANTE (specs/) & TRACKER PLUGGABLE                  │
│  • specs/ = vision, context-map, architecture, adr/, domains/<dom>.md   │
│  • Tracker pluggable : GitHub / Azure DevOps / Jira / backlog/ local    │
├─────────────────────────────────────────────────────────────────────────┤
│ NIVEAU 3 : GARDE-FOUS EXÉCUTABLES, SKILLS MÉTHODO & PACKS STACK         │
│  • Garde-fous locaux & CI (hors harnais) : budget AGENTS.md,            │
│    migrations/backfill, sync specs, blueprint release, linters, tests   │
│  • 5 skills méthodo préfixés (zéro skill de codage) :                   │
│    aurelius-bootstrap, aurelius-adopt, aurelius-frame,                  │
│    aurelius-spec-sync, aurelius-postmortem                              │
│  • Packs stack optionnels (pièges + garde-fous) : ts-node-sql,          │
│    spa-e2e, iac-gitops                                                  │
│  • Adaptateurs harnais optionnels : shims / hooks fail-fast             │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.2. Le Workflow en 5 Étapes

Calibré à la taille du sujet (mini-bilan de 5–10 lignes pour un petit ticket/fix ; cadrage complet + ADR pour une Epic). Le résumé de ces 5 étapes figure directement dans `AGENTS.md` pour s'enclencher automatiquement sur n'importe quel prompt (ex. *« Prends l'issue GitHub #442 »*), sans commande propriétaire ni skill de codage.

1. **Étape 1 — `Cadrer` *(uniquement pour un projet neuf, une nouvelle Epic ou une refonte)*** :
   Utiliser `aurelius-frame` pour transformer un besoin en règles métier (`specs/vision.md`, `specs/domains/`), parcours UX & états d'erreur, décisions d'architecture (`specs/adr/`) et découpage en tickets testables.
2. **Étape 2 — `Préparer (Ready)` *(systématique avant toute édition de code, même sur un petit ticket)*** :
   Charger *uniquement* `specs/domains/<domaine>.md` via `specs/context-map.md`, puis confronter l'énoncé au code, aux invariants métier et aux données réelles sur 4 points :
   - *Cycle de vie complet* : tous les points d'entrée (UI, API, refresh token / flux silencieux, cron, webhook, CLI, imports).
   - *Existant (brownfield)* : impact sur les données/utilisateurs déjà en production (backfill nécessaire ? compatibilité rolling-update N-1 ?).
   - *Cas négatifs & sécurité* : rôles scopés (moindre privilège), contexte/tenant minimal, états inactifs, flags *fail-closed*, valeurs limites.
   - *Preuve attendue (DoD)* : quels tests prouvent l'effet final réel (et pas un simple mock ou toast UI) ?
   - **Règle d'arrêt :** si un point structurant reste ambigu ou contredit une spec domaine, **ne pas deviner et ne pas coder** :
     - *En interactif :* poser 2–3 questions ciblées avant de coder.
     - *En autonome (cron bugfix) :* commenter l'issue avec le diagnostic + questions, poser le label `needs-clarification`, et s'arrêter proprement.
3. **Étape 3 — `Implémenter`** :
   Liberté totale laissée au modèle et aux capacités natives du harnais (planification, TDD, refactoring, sous-agents). Sur un bug : reproduire d'abord par un test qui échoue. Garder la solution simple (KISS) et respecter les invariants de `specs/domains/`.
4. **Étape 4 — `Vérifier (Garde-fous locaux & CI)`** :
   Qualité vérifiée par la machine et non par la bonne volonté du modèle : lint, typage strict, audit sécu, budget `AGENTS.md`, garde-fou migrations zéro-downtime & backfill, tests hors cache, E2E complets, blueprints exécutables de déploiement.
5. **Étape 5 — `Relire & synchroniser`** :
   - Sur tout sujet non trivial, effectuer une relecture en **contexte vierge** (via le mécanisme natif du harnais, une session sur un **autre harnais/modèle**, ou la CI) confrontant le diff au ticket, aux 4 points de l'étape 2 et à `specs/domains/<domaine>.md`.
   - Mettre à jour la vérité vivante (`specs/domains/`, `specs/context-map.md`, `specs/adr/`) via `aurelius-spec-sync` si une règle métier ou un fichier clé change.
   - Après un incident de prod, privilégier l'ajout d'un **garde-fou exécutable** (script/linter/test) plutôt qu'un paragraphe de prose dans `AGENTS.md` via `aurelius-postmortem`.

### 4.3. `AGENTS.md` Mince & Personnalisation par Stack

Un modèle `AGENTS.md` court (**< 120 lignes / < 8 Ko**, vérifié par garde-fou) assemblé selon la stack du projet :
- Support natif du **monorepo imbriqué** (`AGENTS.md` racine + `AGENTS.md` par sous-dépôt : applicatif, IaC, GitOps).
- Sections standardisées : **Contexte & Stack**, **Commandes de Vérité**, **Workflow (5 étapes)**, **Frontières & Règles Non-Négociables**, **Pièges Réels** (max 10 puces), **Index `specs/` & Skills**.
- Compatibilité multi-CLI via shims optionnels d'une ligne (ex. `CLAUDE.md` contenant `@AGENTS.md`) sans jamais dupliquer les instructions.

### 4.4. Skills Méthodo, Packs Stack, Garde-Fous Portables & Adaptateurs Harnais

- Standard ouvert **`.agents/skills/aurelius-<nom>/SKILL.md`** ([agentskills.io](https://agentskills.io)) en remplacement de `.gemini/skills/*.md` et `.gemini/commands/*.toml`.
- **5 skills méthodo ciblés (zéro skill de codage) :** `aurelius-bootstrap` (projet neuf), `aurelius-adopt` (projet existant), `aurelius-frame` (cadrage Epic/refonte), `aurelius-spec-sync` (synchronisation des specs vivantes), `aurelius-postmortem` (capitalisation en garde-fou).
- **Packs stack optionnels :** pièges réels et garde-fous par écosystème (`ts-node-sql`, `spa-e2e`, `iac-gitops`), activés uniquement sur les projets qui utilisent ces technologies.
- **Garde-fous & Blueprints hors harnais :** scripts CLI exécutables (`scripts/guardrails/`) rejoués identiquement en CI, complétés si souhaité par des **adaptateurs de hooks** locaux par harnais pointant vers les mêmes scripts.

---

## 5. Plan d'Expérimentation Pilote & Décisions Tranchées

### 5.1. Critères de succès sur le terrain pilote
1. **Zéro troncature :** `AGENTS.md` du projet pilote réduit de > 200 lignes (~20 Ko, tronqué) à **< 120 lignes** (< 8 Ko) tout en conservant 100 % de la protection qualité via `specs/`, packs et garde-fous.
2. **Garantie mécanique du déploiement :** le runbook de mise en production est verrouillé par un blueprint exécutable + garde CI (impossible de promouvoir sans sauvegardes vérifiées).
3. **Mémoire vivante & étape `Préparer (Ready)` systématique :** `specs/domains/` + `specs/context-map.md` maintenus synchronisés à chaque changement structurant, et plus aucun ticket (même « mineur ») ne démarre sans son mini-bilan 4 points.
4. **Portabilité & zéro conflit harnais :** `AGENTS.md`, `specs/`, les garde-fous et les 6 skills `aurelius-*` s'installent proprement sur n'importe quelle stack et fonctionnent en workflow mixte multi-harnais / multi-modèles sans concurrencer les skills natifs de codage.

### 5.2. Décisions de Phase 0 (tracées dans `docs/adr.md` & `docs/tasks.md`)
1. **Distribution du noyau** : versionné dans chaque dépôt via `init-aurelius.sh` pour la cohérence d'équipe, la CI et le travail multi-modèles.
2. **Adaptateurs multi-harnais à l'init** : noyau standard (`AGENTS.md` + `.agents/skills/aurelius-*`) par défaut + option `--harnesses claude,codex,gemini` générant shims/hooks sans duplication.
3. **Modèle `specs/` & Tracker pluggable** : `specs/` toujours versionné dans Git (*Spec-Anchored*), et option `--tracker github|ado|jira|local` conservant `backlog/{TODO,WIP,DONE}` en mode `local`.
4. **Frontière harnais / méthode** : zéro skill de codage dans Aurelius ; les 5 étapes du quotidien vivent dans `AGENTS.md`, et seuls 6 skills méthodo préfixés `aurelius-*` sont fournis.
5. **Premiers garde-fous génériques livrés** : (a) `check-agents-md-budget.mjs` (< 120 lignes / < 8 Ko), (b) `check-migration-backfill.mjs` (documentation backfill/compatibilité sur migrations), (c) `check-specs-sync.mjs` (alerte changement structurant sans MAJ `specs/`), (d) `release-blueprint.sh.tmpl` (squelette exécutable de mise en prod).
