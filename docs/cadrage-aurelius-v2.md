# Document de Cadrage — Aurelius V2 (L'Usine Logicielle Agentique)

**Statut :** Cadrage initial (clôture de la V1 sur branche `v1-final`)  
**Date :** 2026-12-24  
**Terrain d'expérimentation pilote :** SmartFidelis 2 (`MathFrenchToast/sf2`)  
**Objectif :** Capitaliser ~6 mois d'exploitation intensive d'Aurelius V1 en production sur SF2, confronter nos constats à l'état de l'art 2025–2026 de l'ingénierie agentique, et poser les bases architecturales d'une **Aurelius V2** moderne, portable, personnalisable par stack et réellement *enforceable*.

---

## 1. Contexte & Genèse de la V2

Aurelius V1 (*SpecMethodDevLite*) a été conçue pour structurer le travail des premiers CLI agentiques (Gemini CLI / Claude Code) autour de :
- **Kanban-as-Code** (`specs/` + `backlog/{TODO,WIP,DONE}`),
- **Multi-personas simulés** (`.gemini/skills/` et `.gemini/agents/` : PM, PO, Architect, Designer, Developer, Reviewer),
- **Orchestration par commandes dédiées** (`/aurelius:bootstrap-specs`, `analyze`, `groom-ticket`, `dev-ticket`, `finalize-ticket`, `hotfix`),
- **Directives transverses globales** (`.gemini/gemini.md` / `AGENTS.md`).

Sur **SF2** (monorepo Nx de 11 projets, NestJS, Prisma 6 / PostgreSQL, Vue 3 / Pinia, Playwright, OVHcloud MKS / ArgoCD GitOps), Aurelius V1 a prouvé sa valeur sur les fondamentaux (TDD, KISS/YAGNI, séparation specs/code, discipline post-mortem).  
En revanche, l'évolution conjointe des modèles, des harnais modernes (Antigravity CLI, Claude Code, Codex — avec skills natives, sub-agents, hooks, `/plan`, `/grill-me`, schedules) et l'exploitation en production réelle ont révélé **5 frictions structurelles** qu'une simple retouche de la V1 ne peut plus corriger.

---

## 2. Retours d'Expérience Terrain (SF2 — 6 mois d'exploitation V1)

### 2.1. Ce qui a très bien fonctionné (à conserver en V2)
- **Culture TDD & tests en boucle fermée** : passage progressif du test superficiel (`toBeVisible`) aux tests *Read → Mutate → Persist → Re-read*, *Outbox-to-Click*, *Zero Happy-Path Bias*, *Producteur → Consommateur*, et tests par rôle réel (moindre privilège).
- **Post-mortems systématiques sur chaque hotfix** : les incidents `#638`, `#687`, `#691`, `#692`, `#727`, `#801`, `#804` et `#810` ont chacun produit une règle claire et un test de non-régression durable.
- **Capteurs déterministes en CI** : ex. `scripts/check-zero-downtime-migrations.mjs` (pattern *Expand & Contract* bloquant en CI sur les PR) et `npm run test:e2e:prod:readonly` (26 vérifications automatisées post-déploiement en production).
- **Autonomie ciblée sur tâches récurrentes** : mécanisme `.agents/hooks/rearm-schedules.cjs` + `.agents/schedules.json` permettant de réarmer automatiquement les crons agentiques (`prod-issue-watcher`) après redémarrage du CLI/OS.

### 2.2. Les 5 limites structurelles identifiées

#### Limite 1 — Inflation & troncature silencieuse de `AGENTS.md`
À force d'empiler les retours d'expérience post-mortem (§4.1 à §4.9) et les règles d'exécution dans un unique fichier `sf2/AGENTS.md` (passé de 35 lignes à 205 lignes / ~20 Ko), **le harnais tronque automatiquement les 4 519 derniers octets** à chaque tour.  
Résultat paradoxal : **la section §8.6 pointant vers la procédure officielle de déploiement en production se retrouve dans la zone tronquée !**

#### Limite 2 — Conflit entre orchestration V1 dirigiste et harnais modernes
Aurelius V1 a été conçue avant l'arrivée des primitives natives des CLI modernes :
- Doublon entre `.gemini/agents/*.md`, `.gemini/commands/aurelius/*.toml` et `.agents/skills/*/SKILL.md`.
- Des workflows trop dirigistes (rôles figés, enchaînements `[NEXT_STEP]`, fichiers `backlog/` locaux désynchronisés des GitHub Issues/Projects) entrent en friction avec le pilotage naturel du harnais (`/plan`, `/grill-me`, `invoke_subagent`, MCP GitHub, hooks).

#### Limite 3 — Angle mort de la porte `Ready` & biais « Just Build It » (Cas d'école : Bug prod `#810`)
- En décembre 2026, le ticket `#662` (*afficher la date de dernière connexion des utilisateurs*) a été livré dans une PR groupée `minor-enhancements` sans passer par un vrai grooming `Ready`.
- L'agent a implémenté la mise à jour de `lastLoginAt` sur `login()`, en oubliant **deux évidences métier** :
  1. **Les flux silencieux** : la majorité des utilisateurs actifs (commerçants / admins) restent connectés pendant des semaines via `POST /auth/refresh` (`AuthService.refreshTokens()`) sans jamais repasser par `login()`.
  2. **Les données existantes (brownfield / backfill)** : 145 utilisateurs actifs existaient déjà en base avant le déploiement → affichés à tort *« Jamais connecté »* en production (`#810`).
- **Leçon clé :** Le problème n'était pas un manque de règles dans `AGENTS.md`, mais **l'absence d'une étape systématique de remise en question du ticket (`Ready` Gate)** forçant l'agent à vérifier le cycle de vie complet (y compris flux silencieux), les données existantes et les cas aux limites *avant* d'écrire une ligne de code.

#### Limite 4 — L'illusion de garantie d'une procédure uniquement documentaire (Prose vs Blueprint)
Analyse précise de notre procédure de déploiement production (`docs/operations/procedure-deploiement-production.md`) :
- **Ce qui est réellement garanti aujourd'hui (mécanique / bloquant)** :
  - `check-zero-downtime-migrations.mjs` exécuté dans `.github/workflows/ci.yml` sur chaque PR.
  - L'immuabilité des images promues, le SemVer et le gel des release notes dans `.github/workflows/release-and-promote.yml`.
  - Le job ArgoCD `PreSync` (`sf2-prisma-migrate`) qui bloque le rollout des pods si une migration SQL échoue.
- **Ce qui N'EST PAS garanti aujourd'hui (purement déclaratif)** :
  - Rien n'empêche un humain ou un agent de lancer `gh workflow run release-and-promote.yml --ref main` **sans** avoir exécuté l'Étape 1 (relevé baseline/compteurs), **sans** avoir certifié l'Étape 2 (double backup `pg_dump -Fc` + `VolumeSnapshot` Cinder CSI `READYTOUSE=true`), **sans** avoir validé `test:e2e:preprod`, ni d'oublier l'Étape 5 (`test:e2e:prod:readonly` + back-merge `main → develop`).
  - Et comme §8.6 de `sf2/AGENTS.md` est tronqué au chargement, dans une session neuve l'agent ne verrait même plus l'obligation de consulter le runbook !
- **Principe V2 :** *Une procédure critique qui n'existe qu'en prose dans un `.md` est un vœu pieux.* Pour être garantie, elle doit combiner **3 verrous déterministes** :
  1. **Verrou 1 — Blueprint exécutable unique** (ex. `scripts/release-prod.sh` / skill dédiée) enchaînant de façon atomique (`set -euo pipefail`) : pré-contrôle migrations & pré-prod → baseline SQL → `pg_dump` + `pg_restore --list` + SHA-256 → `CHECKPOINT` + `VolumeSnapshot` `READYTOUSE=true` → déclenchement promotion → attente ArgoCD `Healthy` + parité compteurs → `test:e2e:prod:readonly`.
  2. **Verrou 2 — Garde CI & GitHub Environment Protection (`production`)** : inputs de preuve vérifiables sur `workflow_dispatch` (ou jobs `pre-flight` / `post-deploy` intégrés) + *Required Reviewers* sur l'environnement GitHub `production`.
  3. **Verrou 3 — Hook / Policy du harnais agent (`PreToolUse`)** : interception déterministe dans `.agents/hooks.json` qui bloque tout appel brut à `gh workflow run release-and-promote.yml` ou commande destructive sans passage par le wrapper certifié / preuve de backup récent.

#### Limite 5 — Prose accumulée au lieu de capteurs automatisés
Beaucoup de nos règles §4.1–§4.9 sont encore des paragraphes de texte confiés à la vigilance du LLM alors qu'une partie peut être déplacée dans le **harnais déterministe** (ESLint rules interdisant `any` sur `handleSave` ou `.catch(() => [])`, scripts de contrôle de migrations/backfill, helpers de test E2E imposant l'écouteur HTTP 403/5xx).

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

Aurelius V2 abandonne la logique « gros fichier monolithique + 6 personas simulés rigides » au profit d'une **usine logicielle composable en 3 couches** :

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ COUCHE 1 : MINI-MÉTHODE PORTABLE (~60–80 lignes, 100 % stack-agnostique)│
│  • Posture critique : Anti-Sycophancy / Question-First / Refusal-to-Guess│
│  • Boussole qualité : Maintenable (KISS/SOLID/DRY), Cohérent codebase,  │
│                       À jour & sourcé, Sûr par défaut (fail-closed)     │
│  • 4 Portes calibrées : Ready → Build → Sensors → Fresh-Context Review  │
├─────────────────────────────────────────────────────────────────────────┤
│ COUCHE 2 : AGENTS.md MINCE & PERSONNALISABLE PAR STACK (~80–120 lignes) │
│  • Profil de stack & versions (Backend, ORM, Front, E2E, Infra/GitOps)  │
│  • Commandes exactes non-interactives (lint, build, test, migrate)      │
│  • Frontières d'architecture, GitFlow & 5–10 pièges non découvrables    │
│  • Index (pointeurs vers docs/, runbooks exécutables & packs Skills)    │
├─────────────────────────────────────────────────────────────────────────┤
│ COUCHE 3 : PACKS STACK (SKILL.md) & CAPTEURS DÉTERMINISTES (Blueprints) │
│  • Skills de portes : ready-check, fresh-review, prod-issue-watcher     │
│  • Packs stack à la demande : nestjs-prisma, vue3-pinia-e2e, k8s-gitops │
│  • Capteurs exécutables : scripts CI (migrations, backfill, release),   │
│    règles ESLint/typecheck, hooks PreToolUse & auto-rearm schedules     │
└─────────────────────────────────────────────────────────────────────────┘
```

### 4.1. Couche 1 — Les 4 Portes de l'Usine Logicielle

Calibrées à la taille du ticket (mini-bilan de 10 lignes pour un petit ticket/fix ; `/grill-me` + `/plan` pour une feature structurante), mais **jamais sautées** :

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
   Qualité vérifiée par le système et non par la bonne volonté du modèle : lint, typage strict, audit sécu, garde migrations zéro-downtime, tests hors cache, E2E complets, blueprints exécutables de déploiement. Chaque nouveau post-mortem cherche d'abord à ajouter un **capteur automatisé** plutôt qu'un paragraphe de prose.
4. **Porte 4 — `Fresh-Context Review` (Critique Découplé)** :
   Avant ouverture de PR sur tout sujet non trivial, une passe de relecture en contexte vierge (sous-agent *read-only*) confronte le diff aux 4 axes de la Porte 1, à la cohérence codebase et aux règles de sécurité/tests.

### 4.2. Couche 2 — Personnalisation par Stack (`AGENTS.md` modulaire)

Un générateur / template de `AGENTS.md` court (< 120 lignes, jamais tronqué) assemblé selon la stack du projet :
- Support natif du **monorepo imbriqué** (`AGENTS.md` racine workspace + `AGENTS.md` par sous-dépôt : applicatif, IaC, GitOps).
- Emplacements standardisés : **Stack & Versions**, **Commandes de Vérité**, **Frontières & GitFlow**, **Pièges Réels** (max 10 puces), **Index Skills & Docs**.

### 4.3. Couche 3 — Packs Stack & Procédures Exécutables

- Adoption du standard ouvert **`.agents/skills/<skill-name>/SKILL.md`** (compatible `agentskills.io`, Antigravity CLI, Claude Code, Codex) en remplacement de `.gemini/skills/*.md` et `.gemini/commands/*.toml`.
- Bibliothèques de packs réutilisables par stack (ex. `pack-nestjs-prisma`, `pack-vue3-pinia-e2e`, `pack-terraform-terragrunt`, `pack-argocd-gitops`) activés uniquement sur les projets qui utilisent ces technologies.
- Transformation des runbooks critiques (ex. mise en production) en **Blueprints exécutables + garde CI + hook `PreToolUse`**.

---

## 5. Plan d'Expérimentation Pilote sur SF2 & Questions Ouvertes V2

### 5.1. Critères de succès sur le terrain pilote SF2
1. **Zéro troncature :** `sf2/AGENTS.md` réduit de ~205 lignes (> 20 Ko, tronqué de 4,5 Ko) à **< 120 lignes** (< 8 Ko) tout en conservant 100 % de la protection qualité via les packs skills et capteurs.
2. **Garantie mécanique du déploiement :** la procédure `procedure-deploiement-production.md` est verrouillée par un blueprint exécutable + garde CI/hook (impossible de promouvoir sans backup certifié).
3. **Porte `Ready` systématique :** plus aucun ticket (même « mineur ») ne démarre sans son mini-bilan 4 axes (cycle de vie, existant/backfill, cas négatifs, DoD) — prévenant des incidents de classe `#810`.
4. **Portabilité prouvée :** la Couche 1 + le générateur de Couche 2 s'installent proprement sur un autre projet de stack différente sans aucune référence résiduelle à SF2.

### 5.2. Décisions à trancher ensemble au démarrage de la branche V2
1. **Distribution de la Couche 1** : installée en global (`~/.gemini/skills/` ou équivalent) ou copiée/versionnée dans chaque dépôt via un CLI/script d'init ?
2. **Sort de la PR `#4` (`antigravity-migration`)** : la fermer/remplacer directement par la branche V2 (puisque PR `#4` utilisait `.agent/` au singulier et l'ancienne structure V1) ?
3. **Ergonomie de la Porte `Ready` en mode interactif** : mini-bilan systématique de 5–10 lignes avec validation rapide avant tout ticket, ou déclenchement bloquant uniquement en cas d'ambiguïté/impact données/sécurité ?
4. **Premiers capteurs SF2 à coder en pilote** : (a) script blueprint `release-prod` + garde `release-and-promote.yml`, (b) règle/script vérifiant qu'une nouvelle colonne/table ajoutée en migration Prisma documente explicitement son backfill (`-- backfill: none | <reason>`), (c) règle ESLint anti-`any` sur `handleSave` / `.catch(() => [])`.
