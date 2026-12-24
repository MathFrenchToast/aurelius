# Document de Cadrage — Aurelius V2 (L'Usine Logicielle Agentique)

**Statut :** Cadrage amendé — portabilité multi-harnais / multi-modèles / multi-stacks  
**Date :** 2026-12-24  
**Terrain d'expérimentation pilote :** Projet pilote `SF2` (application SaaS multi-tenant en production)  
**Objectif :** Capitaliser ~6 mois d'exploitation intensive d'Aurelius V1 en production sur SF2, confronter nos constats à l'état de l'art 2025–2026 de l'ingénierie agentique, et poser les bases architecturales d'une **Aurelius V2** moderne, portable, personnalisable par stack et réellement *enforceable*.

---

## 1. Contexte & Genèse de la V2

Aurelius V1 (*SpecMethodDevLite*) a été conçue pour structurer le travail des premiers CLI agentiques (Gemini CLI / Claude Code) autour de :
- **Kanban-as-Code** (`specs/` + `backlog/{TODO,WIP,DONE}`),
- **Multi-personas simulés** (`.gemini/skills/` et `.gemini/agents/` : PM, PO, Architect, Designer, Developer, Reviewer),
- **Orchestration par commandes dédiées** (`/aurelius:bootstrap-specs`, `analyze`, `groom-ticket`, `dev-ticket`, `finalize-ticket`, `hotfix`),
- **Directives transverses globales** (`.gemini/gemini.md` / `AGENTS.md`).

Sur **SF2** (monorepo TypeScript full-stack multi-apps : API Node/ORM SQL, SPA front, E2E navigateur, déploiement Kubernetes GitOps), Aurelius V1 a prouvé sa valeur sur les fondamentaux (TDD, KISS/YAGNI, séparation specs/code, discipline post-mortem).  
En revanche, l'évolution conjointe des modèles, des harnais modernes (Claude Code, Antigravity CLI, Codex CLI, Gemini CLI, Cursor — avec skills modulaires, délégation en contexte isolé, modes planification/clarification, MCP, hooks) et l'exploitation en production réelle ont révélé **5 frictions structurelles** qu'une simple retouche de la V1 ne peut plus corriger.

---

## 2. Retours d'Expérience Terrain (SF2 — 6 mois d'exploitation V1)

### 2.1. Ce qui a très bien fonctionné (à conserver en V2)
- **Culture TDD & tests en boucle fermée** : passage progressif du test superficiel (`toBeVisible`) aux tests *Read → Mutate → Persist → Re-read*, *Outbox-to-Click*, *Zero Happy-Path Bias*, *Producteur → Consommateur*, et tests par rôle réel (moindre privilège).
- **Post-mortems systématiques sur chaque hotfix** : chaque incident de production a systématiquement produit une règle claire et un test de non-régression durable.
- **Capteurs déterministes en CI** : ex. script de vérification des migrations zéro-downtime (pattern *Expand & Contract* bloquant en CI sur les PR) et suite E2E *read-only* automatisée post-déploiement en production.
- **Autonomie ciblée sur tâches récurrentes** : mécanisme de réarmement automatique des tâches planifiées de veille/triage après redémarrage de l'environnement local.

### 2.2. Les 5 limites structurelles identifiées

#### Limite 1 — Inflation & troncature silencieuse de `AGENTS.md`
À force d'empiler les retours d'expérience post-mortem (§4.1 à §4.9) et les règles d'exécution dans un unique fichier `AGENTS.md` projet (passé de 35 lignes à > 200 lignes / ~20 Ko), **le harnais tronque automatiquement les derniers kilo-octets** à chaque tour.  
Résultat paradoxal : **la section finale pointant vers le runbook critique de déploiement en production se retrouve dans la zone tronquée !**

#### Limite 2 — Conflit entre orchestration V1 dirigiste et harnais modernes
Aurelius V1 a été conçue avant l'arrivée des primitives natives des CLI modernes :
- Doublon entre `.gemini/agents/*.md`, `.gemini/commands/aurelius/*.toml` et `.agents/skills/*/SKILL.md`.
- Des workflows trop dirigistes (rôles figés, enchaînements `[NEXT_STEP]`, fichiers `backlog/` locaux désynchronisés des GitHub Issues/Projects) entrent en friction avec les primitives natives des harnais modernes (modes planification/interview, délégation en contexte isolé, MCP, hooks) — tout en exigeant de **ne pas recoupler la V2 à un harnais unique**.

#### Limite 3 — Angle mort de la porte `Ready` & biais « Just Build It » (Cas d'école : suivi de dernière connexion)
- Un ticket mineur (*afficher la date de dernière connexion des utilisateurs*) a été livré dans une PR groupée d'évolutions mineures sans passer par un vrai grooming `Ready`.
- L'agent a implémenté la mise à jour du champ d'horodatage uniquement sur le flux interactif de connexion (`login`), en oubliant **deux évidences métier** :
  1. **Les flux silencieux** : la majorité des utilisateurs actifs restent connectés durablement via le renouvellement automatique de session (refresh token) sans repasser par l'écran de connexion.
  2. **Les données existantes (brownfield / backfill)** : l'ensemble des comptes déjà actifs en base avant déploiement n'avaient aucune donnée rétroactive → affichés à tort *« Jamais connecté »* en production.
- **Leçon clé :** Le problème n'était pas un manque de règles dans `AGENTS.md`, mais **l'absence d'une étape systématique de remise en question du ticket (`Ready` Gate)** forçant l'agent à vérifier le cycle de vie complet (y compris flux silencieux), les données existantes et les cas aux limites *avant* d'écrire une ligne de code.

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

#### Limite 5 — Prose accumulée au lieu de capteurs automatisés
Beaucoup de nos règles §4.1–§4.9 sont encore des paragraphes de texte confiés à la vigilance du LLM alors qu'une partie peut être déplacée dans le **harnais déterministe** (règles de linter interdisant `any` sur les callbacks de sauvegarde ou les `.catch()` silencieux, scripts de contrôle de migrations/backfill, helpers de test E2E imposant l'écouteur HTTP 403/5xx).

---

## 3. État de l'Art & Références Vérifiées (2025–2026)

Nos constats terrain convergent directement avec les standards et retours d'expérience publiés en 2025–2026 par des sources diversifiées :

| Axe | Source / Référence | Enseignement clé pour Aurelius V2 |
| :--- | :--- | :--- |
| **Standard `AGENTS.md`** | [AGENTS.md (Agentic AI Foundation)](https://agents.md) & [ETH Zurich — *Evaluating AGENTS.md* (`arXiv:2602.11988`)](https://arxiv.org/abs/2602.11988) | Garder `AGENTS.md` mince (« README pour machines ») : uniquement les commandes exactes, frontières d'architecture et pièges non inférables. Un contexte verbeux coûte +20 %+ de tokens et peut dégrader le taux de réussite. |
| **Skills modulaires** | [Agent Skills Open Standard (`agentskills.io`)](https://agentskills.io) | Utiliser des packs `SKILL.md` (+ `scripts/` + `references/`) chargés à la demande (*progressive disclosure*) plutôt qu'un fichier monolithique toujours chargé. |
| **Constitution vs Specs** | [GitHub Spec Kit (`github/spec-kit`)](https://github.com/github/spec-kit) & [Birgitta Böckeler / Thoughtworks (`martinfowler.com`)](https://martinfowler.com) | Séparer une **`constitution`** stable (principes d'ingénierie, posture, qualité) des artefacts de livraison (`spec`, `plan`, `tasks`), dosés proportionnellement à la taille du ticket. |
| **Clarify-First & Anti-Sycophancy** | [Addy Osmani — `interview-me` (`addyosmani/agent-skills`)](https://github.com/addyosmani/agent-skills) ([addyosmani.com](https://addyosmani.com)) & préprints 2025–2026 sur [arXiv](https://arxiv.org) (*Interactive Agents to Overcome Ambiguity in Software Engineering*, *Ask or Assume?*, *ClarifyCodeBench*) | Les agents performants souffrent du biais « Just Build It » et de sycophancy RLHF (*alignment debt*). Parade structurelle : phase explicite de détection d'ambiguïté + *refusal-to-guess* + questions ciblées avant toute édition de code, complétée par un critique découplé. |
| **Blueprints déterministes** | [Stripe — *Minions & Blueprints* (`stripe.dev`)](https://stripe.dev) | Alterner **nœuds agentiques** (raisonnement/code) et **nœuds déterministes** (lint, typecheck, CI, gardes). C'est le système qui encadre l'agent, pas l'inverse. |
| **Compounding Harness Engineering** | [Mitchell Hashimoto — *My AI Adoption Journey* (`mitchellh.com`, fév. 2026)](https://mitchellh.com) | *« Quand un agent fait une erreur, ne corrige pas seulement le code : corrige le harnais »* (tests, linters, scripts, hooks) pour capitaliser la fiabilité dans le temps sans gonfler la prose. |
| **Agentic Engineering** | [Simon Willison — *Agentic Engineering Patterns* (`simonwillison.net`)](https://simonwillison.net) | Distinguer *vibe coding* et *agentic engineering* : la génération de code étant quasi gratuite, le vrai enjeu devient la **maintenabilité, la cohérence codebase, le typage strict et la vérification**. |
| **Design de Harnais** | [Anthropic — *Building Effective Agents* & *Effective Harnesses for Long-Running Agents* (`anthropic.com`)](https://www.anthropic.com) | Privilégier des workflows simples et composables avec des portes de vérification claires plutôt que des graphes multi-agents rigides et sur-spécifiés. |

---

## 4. Architecture Cible Proposée — Aurelius V2 (Modèle en 3 Couches)

Aurelius V2 abandonne la logique « gros fichier monolithique + 6 personas simulés rigides » au profit d'une **usine logicielle composable en 3 couches**, strictement **agnostique du harnais, du modèle et de la stack**.

### 4.0. Invariants de Portabilité (Multi-Harnais, Multi-Modèles & Multi-Stacks)

Aurelius V2 doit fonctionner de façon identique quel que soit le CLI/IDE utilisé par chaque contributeur, y compris en **workflow mixte (*Cross-Harness / Cross-Model*)** : par exemple, développement piloté sur Antigravity CLI ou Codex CLI et revue critique (Porte 4) exécutée sur **Claude Code** (ex. Claude Opus) ou en CI.

1. **Zéro couplage propriétaire dans le noyau :** aucun fichier canonique (`AGENTS.md`, `.agents/skills/*/SKILL.md`, scripts de capteurs) ne référence de commande slash propriétaire, de nom d'outil spécifique à un harnais ni de modèle précis. Les protocoles sont décrits en langage naturel et appuyés par des scripts standards (`sh`, `node`, `python`, `make`).
2. **Séparation « Standards Ouverts » vs « Adaptateurs Minces » :**
   - **Noyau portable (source unique de vérité versionnée dans le dépôt)** : `AGENTS.md` ([agents.md](https://agents.md/)), `.agents/skills/<nom>/SKILL.md` ([agentskills.io](https://agentskills.io/specification)), scripts exécutables autonomes (`scripts/`), linters, tests et pipelines CI/CD.
   - **Adaptateurs optionnels par harnais (zéro duplication de contenu)** :
     - *Claude Code* : lit `AGENTS.md` en fallback si aucun `CLAUDE.md` n'existe, ou importe `@AGENTS.md` dans un `CLAUDE.md` d'une ligne ([code.claude.com — Memory](https://code.claude.com/docs/en/memory)) ; découvre `.agents/skills/` (ou symlink `.claude/skills/`) ; hooks optionnels dans `.claude/settings.json` (`PreToolUse`, exit `2` — [code.claude.com — Hooks](https://code.claude.com/docs/en/hooks)).
     - *Codex CLI* : lit nativement `AGENTS.md` et `.agents/skills/` ([github.com/openai/codex](https://github.com/openai/codex)).
     - *Gemini CLI / Antigravity CLI* : lit `AGENTS.md` (ou configuration contexte dédiée) et `.agents/skills/` ; hooks optionnels dédiés ([geminicli.com — Hooks](https://geminicli.com/docs/hooks/)).
3. **Les verrous obligatoires vivent hors harnais :** les formats de hooks différant d'un CLI à l'autre, **aucune garantie de sécurité ou de qualité ne repose uniquement sur un hook de harnais**. Les barrières bloquantes sont portées par les scripts CLI, linters/typecheckers, pre-commit, CI/CD et protections d'environnement Git. Un hook d'agent n'est qu'un confort *fail-fast* local appelant le même script agnostique.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ COUCHE 1 : MINI-MÉTHODE PORTABLE (~60–80 lignes)                        │
│  100 % agnostique de la stack, du harnais et du modèle                  │
│  • Posture critique : Anti-Sycophancy / Question-First / Refusal-to-Guess│
│  • Boussole qualité : Maintenable (KISS/SOLID/DRY), Cohérent codebase,  │
│                       À jour & sourcé, Sûr par défaut (fail-closed)     │
│  • 4 Portes calibrées : Ready → Build → Sensors → Fresh-Context Review  │
├─────────────────────────────────────────────────────────────────────────┤
│ COUCHE 2 : AGENTS.md MINCE & PERSONNALISABLE PAR STACK (~80–120 lignes) │
│  Source unique (+ shims fins optionnels ex. CLAUDE.md = @AGENTS.md)     │
│  • Profil de stack & versions (Backend, DB/ORM, Front, E2E, Infra)      │
│  • Commandes exactes non-interactives (lint, build, test, migrate)      │
│  • Frontières d'architecture, GitFlow & 5–10 pièges non découvrables    │
│  • Index (pointeurs vers docs/, runbooks exécutables & packs Skills)    │
├─────────────────────────────────────────────────────────────────────────┤
│ COUCHE 3 : PACKS STACK (.agents/skills/) & CAPTEURS HORS-HARNAIS        │
│  • Skills de portes neutres : ready-check, fresh-review, issue-triage   │
│  • Packs stack modulaires : ts-node-sql, python-api, go-service,        │
│    spa-e2e, iac-gitops (chargés à la demande selon le projet)           │
│  • Capteurs déterministes portables : scripts CLI/CI (migrations,       │
│    backfill, release blueprint), linters, typecheck, Git env guards     │
│  • Adaptateurs harnais optionnels : symlinks skills / hooks fail-fast   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.1. Couche 1 — Les 4 Portes de l'Usine Logicielle

Calibrées à la taille du ticket (mini-bilan de 5–10 lignes pour un petit ticket/fix ; phase d'interview de clarification + plan écrit pour une feature structurante — quel que soit le harnais utilisé), mais **jamais sautées** :

1. **Porte 1 — `Ready` (Ambiguïté & Mini-Spec)** :
   Avant d'éditer le moindre fichier, confronter l'énoncé au code et aux données réelles sur 4 axes :
   - *Cycle de vie complet* : tous les points d'entrée (UI, API, refresh token, cron, webhook, CLI, imports).
   - *Existant (brownfield)* : impact sur les données/utilisateurs déjà en production (backfill nécessaire ? compatibilité rolling-update N-1 ?).
   - *Cas négatifs & sécurité* : rôles scopés, contexte/tenant nu, états inactifs, flags *fail-closed*, valeurs limites.
   - *DoD vérifiable* : quels tests prouvent l'effet final réel (et pas un simple mock ou toast UI) ?
   - **Règle d'arrêt :** si un point structurant reste ambigu, poser les questions ciblées (ou commenter l'issue) avant de coder.
2. **Porte 2 — `Build` (TDD Autonome)** :
   Liberté tactique de l'agent dans le cadre validé en Porte 1 : lire d'abord les patterns existants de la codebase (cohérence), développer en TDD (unitaires + intégration/E2E boucle fermée), garder la solution simple et maintenable.
3. **Porte 3 — `Sensors` (Nœuds Déterministes / *Compounding Harness*)** :
   Qualité vérifiée par le système et non par la bonne volonté du modèle : lint, typage strict, audit sécu, garde migrations zéro-downtime, tests hors cache, E2E complets, blueprints exécutables de déploiement. Chaque nouveau post-mortem cherche d'abord à ajouter un **capteur automatisé portable** (script/linter/CI) plutôt qu'un paragraphe de prose.
4. **Porte 4 — `Fresh-Context Review` (Critique Découplé & Cross-Model)** :
   Avant ouverture ou merge de PR sur tout sujet non trivial, une passe de relecture en **contexte vierge** confronte le diff aux 4 axes de la Porte 1, à la cohérence codebase et aux règles de sécurité/tests. Le skill `.agents/skills/fresh-review/SKILL.md` est conçu pour fonctionner indifféremment via un sous-agent *read-only* du même harnais, une session dédiée sur un **autre harnais/modèle** (ex. reviewer sous Claude Code / Opus sur un diff produit par un autre agent), ou une passe automatisée en CI.

### 4.2. Couche 2 — Personnalisation par Stack (`AGENTS.md` modulaire)

Un générateur / template de `AGENTS.md` court (< 120 lignes, jamais tronqué) assemblé selon la stack du projet :
- Support natif du **monorepo imbriqué** (`AGENTS.md` racine workspace + `AGENTS.md` par sous-dépôt : applicatif, IaC, GitOps).
- Emplacements standardisés : **Stack & Versions**, **Commandes de Vérité**, **Frontières & GitFlow**, **Pièges Réels** (max 10 puces), **Index Skills & Docs**.
- Compatibilité multi-CLI via shims optionnels d'une ligne (ex. `CLAUDE.md` contenant `@AGENTS.md`) sans jamais dupliquer les instructions.

### 4.3. Couche 3 — Packs Stack, Capteurs Portables & Adaptateurs Harnais

- Adoption du standard ouvert **`.agents/skills/<skill-name>/SKILL.md`** ([agentskills.io](https://agentskills.io)) en remplacement de `.gemini/skills/*.md` et `.gemini/commands/*.toml`.
- Bibliothèques de packs réutilisables et indépendants par écosystème (ex. `pack-ts-node-sql`, `pack-spa-e2e`, `pack-python-api`, `pack-go-service`, `pack-iac-gitops`), activés uniquement sur les projets qui utilisent ces technologies.
- Transformation des runbooks critiques (ex. mise en production) en **Blueprints CLI exécutables + garde CI/CD** (verrous obligatoires, 100 % agnostiques du harnais), complétés si souhaité par des **adaptateurs de hooks** locaux par harnais (`.claude/settings.json`, `.gemini/settings.json`, etc.) pointant vers le même script de garde.

---

## 5. Plan d'Expérimentation Pilote sur SF2 & Questions Ouvertes V2

### 5.1. Critères de succès sur le terrain pilote SF2
1. **Zéro troncature :** `AGENTS.md` du projet pilote réduit de > 200 lignes (~20 Ko, tronqué) à **< 120 lignes** (< 8 Ko) tout en conservant 100 % de la protection qualité via les packs skills et capteurs.
2. **Garantie mécanique du déploiement :** le runbook de mise en production est verrouillé par un blueprint exécutable + garde CI (impossible de promouvoir sans sauvegardes vérifiées).
3. **Porte `Ready` systématique :** plus aucun ticket (même « mineur ») ne démarre sans son mini-bilan 4 axes (cycle de vie, existant/backfill, cas négatifs, DoD).
4. **Portabilité prouvée :** la Couche 1 + le générateur de Couche 2 s'installent proprement sur un autre projet de stack différente et fonctionnent sur plusieurs harnais/modèles sans aucune référence résiduelle à SF2.

### 5.2. Décisions à trancher ensemble au démarrage de la branche V2
1. **Distribution de la Couche 1** : installée en global (`~/.agents/skills/` ou équivalent) ou copiée/versionnée dans chaque dépôt via un CLI/script d'init ?
2. **Stratégie d'adaptateurs multi-harnais à l'init** : générer uniquement le noyau standard (`AGENTS.md` + `.agents/skills/`), ou proposer des options d'adaptateurs par harnais cible (`--claude` → shim `CLAUDE.md` + `.claude/settings.json`, `--gemini`, `--codex`) ?
3. **Ergonomie de la Porte `Ready` en mode interactif** : mini-bilan systématique de 5–10 lignes avec validation rapide avant tout ticket, ou déclenchement bloquant uniquement en cas d'ambiguïté/impact données/sécurité ?
4. **Premiers capteurs génériques à prototyper sur le pilote SF2** : (a) blueprint exécutable de release + garde CI, (b) script de contrôle de documentation du backfill sur les migrations SQL/ORM, (c) règles de linter anti-`any` sur les callbacks de sauvegarde et anti-`.catch()` silencieux.
