# Aurelius V2 — Workflow Léger, Specs Vivantes & Garde-Fous

Une méthodologie de développement assisté par IA **légère, portable et sans friction**, conçue pour tirer parti des harnais modernes (Claude Code, Antigravity CLI, Codex CLI, Gemini CLI, Cursor) **sans entrer en conflit avec leurs capacités natives de codage**.

> La version V1 historique (*SpecMethodDevLite*) reste intacte sur la branche `main`.

---

## 1. Philosophie V2

Les modèles et les harnais savent aujourd'hui planifier, explorer, coder et tester nativement. Aurelius V2 abandonne donc les 6 personas simulés et les commandes rigides de la V1 pour se concentrer uniquement sur **ce qu'aucun harnais ne peut deviner seul** :

1. **Un `AGENTS.md` mince (< 120 lignes / < 8 Ko)** : source unique, jamais tronquée, contenant le workflow en 5 étapes, les commandes exactes et au maximum 10 pièges réels.
2. **Une mémoire vivante dans Git (`specs/`)** : invariants métier par domaine (`specs/domains/`), index léger (`specs/context-map.md`) et décisions d'architecture (`specs/adr/`), chargés **à la demande**.
3. **Des garde-fous déterministes hors harnais (`scripts/guardrails/`)** : scripts exécutables identiquement en local et en CI (budget `AGENTS.md`, contrôle backfill/migrations, synchronisation des specs, blueprint de release).
4. **Zéro skill de codage générique** : seuls 6 skills méthodo préfixés `aurelius-*` (standard ouvert `.agents/skills/`), afin de ne jamais concurrencer les skills natifs du harnais.

---

## 2. Installation / Mise à jour dans un projet

```bash
# Exemple projet SaaS sur GitHub avec Claude Code + Gemini/Antigravity et 2 packs stack
./init-aurelius.sh ../mon-projet \
  --tracker github \
  --harnesses claude,gemini \
  --packs ts-node-sql,spa-e2e

# Exemple projet autonome sans tracker externe (conserve backlog/{TODO,WIP,DONE})
./init-aurelius.sh ../mon-projet --tracker local

# Prévisualisation sans écriture
./init-aurelius.sh ../mon-projet --dry-run
```

L'installeur est **idempotent et non destructif** :
- Il met à jour `.agents/skills/aurelius-*`, `scripts/guardrails/` et `specs/packs/`.
- Il **n'écrase jamais** un `AGENTS.md` ni les fichiers `specs/` déjà personnalisés.

---

## 3. Le Workflow en 5 Étapes

Le workflow est inscrit directement dans `AGENTS.md` (~20 lignes) et s'enclenche naturellement sur n'importe quel prompt (ex. *« Prends l'issue GitHub #442 »*), sans commande slash propriétaire :

1. **Cadrer** *(uniquement sur une nouvelle Epic, refonte ou sujet flou)* — skill `aurelius-frame` pour poser règles métier, parcours UX et ADR dans `specs/`.
2. **Préparer (`Ready`)** *(systématique avant d'éditer du code, même sur un petit ticket)* :
   - Lire uniquement `specs/domains/<domaine>.md` via `specs/context-map.md`.
   - Faire un mini-bilan 4 points : **cycle de vie complet** (dont flux silencieux / refresh token), **existant / backfill**, **cas négatifs & sécurité**, **preuve attendue (DoD)**.
   - **Règle d'arrêt :** si un point structurant est ambigu ou contredit une spec, ne pas deviner et ne pas coder (poser 2–3 questions en interactif, ou commenter l'issue + label `needs-clarification` en mode cron autonome).
3. **Implémenter** — liberté totale laissée au harnais/LLM (TDD, solution simple KISS, respect des invariants de `specs/domains/`).
4. **Vérifier (garde-fous)** — exécuter les commandes de vérité et `scripts/guardrails/` (rejoués identiquement en CI).
5. **Relire & synchroniser** — revue du diff en contexte vierge (`aurelius-review`, sous-agent *read-only* ou autre CLI/modèle) + mise à jour de `specs/` (`aurelius-spec-sync`) + capitalisation en garde-fou après un bug de prod (`aurelius-postmortem`).

---

## 4. Structure du Dépôt

```text
.
├── init-aurelius.sh                   # Installeur / updater V2
├── docs/
│   ├── cadrage-aurelius-v2.md         # Cadrage & REX terrain
│   ├── rex-ab-v1-vs-v2.md             # REX anonymisé test A/B V1 vs V2 sur projet pilote
│   ├── adr.md                         # Décisions d'architecture V2
│   └── tasks.md                       # Plan d'implémentation
├── core/
│   ├── templates/                     # AGENTS.md.tmpl, specs/, backlog/ (si --tracker local)
│   ├── skills/                        # 6 skills méthodo préfixés aurelius-* (zéro skill de codage)
│   └── guardrails/                    # Scripts exécutables portables (local + CI)
├── packs/                             # Packs optionnels par stack (ts-node-sql, spa-e2e, iac-gitops)
├── adapters/                          # Adaptateurs minces par harnais (claude, codex, gemini)
└── automate/                          # Exemples CI GitHub Actions & cron bugfix autonome
```

## 5. Skills Aurelius (`aurelius-*`)

| Skill | Usage |
| :--- | :--- |
| `aurelius-bootstrap` | Amorcer `AGENTS.md` + `specs/` sur un nouveau projet (greenfield). |
| `aurelius-adopt` | Adopter Aurelius V2 sur un dépôt existant ou migrer depuis V1 (brownfield). |
| `aurelius-frame` | Cadrer une Epic ou refonte dans `specs/` + ADR avant découpage en tickets. |
| `aurelius-review` | Relire un diff en contexte vierge avant PR via 5 vérifications binaires adverses (dont frontières *fail-closed* & composition). |
| `aurelius-spec-sync` | Synchroniser `specs/` (`domains/`, `architecture.md`, `context-map.md`, `vision.md`, `adr/`), nettoyer `AGENTS.md §5` et archiver (`--tracker local`). |
| `aurelius-postmortem` | Transformer un incident de prod en garde-fou exécutable / primitive unique et mettre à jour `specs/architecture.md` ou `adr/` si besoin. |

### Matrice de Propriété (Étapes & Skills vs Artefacts)

| Étape / Skill | `AGENTS.md` | `vision.md` | `context-map` | `architecture` | `domains/` | `adr/` | `packs/` | `guardrails/` | Tracker / `backlog/` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `aurelius-bootstrap` | ✏️ | ✏️ | ✏️ | ✏️ | ✏️ | ✏️ (`ADR-001`) | 👁️ | 👁️ | 👁️ |
| `aurelius-adopt` | ✏️ | ✏️ | ✏️ | ✏️ | ✏️ (1–2) | 👁️ | 👁️ | ✏️ | — |
| 1. `aurelius-frame` | 👁️ | ✏️ *(si périmètre)* | ✏️ | ✏️ *(si frontière)* | ✏️ | ✏️ | — | — | ✏️ (`TODO`) |
| 2. `Préparer (Ready)` | 👁️ | — | 👁️ | 👁️ *(si frontière)* | 👁️ | — | — | — | 👁️ / 💬 |
| 3. `Implémenter` | 👁️ | — | — | 👁️ *(primitives)* | 👁️ | — | 👁️ | — | ✏️ *(local → `WIP`)* |
| 4. `Vérifier` | 👁️ | — | — | — | — | — | — | 👁️ | — |
| 5a. `aurelius-review` | 👁️ | — | 👁️ | 👁️ | 👁️ | — | — | 👁️ | 👁️ |
| 5b. `aurelius-spec-sync` | ✏️ *(ménage §5)* | ✏️ *(si majeur)* | ✏️ | ✏️ *(si frontière)* | ✏️ | ✏️ | — | 👁️ | ✏️ *(local → `DONE`)* |
| `aurelius-postmortem` | ✏️ *(§5 / ménage)* | — | — | ✏️ *(si primitive)* | ✏️ | ✏️ *(si archi)* | — | ✏️ | ✏️ *(issue liée)* |

*Légende : `✏️` Créer / Modifier / Nettoyer · `👁️` Consulter / Vérifier · `💬` Commenter si ambigu.*

## 6. Garde-fous Portables (`core/guardrails/`)

- `check-agents-md-budget.mjs` : vérifie que chaque `AGENTS.md` du dépôt (monorepo supporté) reste **< 120 lignes et < 8 Ko**.
- `check-migration-backfill.mjs` : détecte les opérations destructives sans note `-- expand-contract:` et les ajouts de colonnes/tables sans note `-- backfill:`.
- `check-specs-sync.mjs` : signale (ou bloque avec `--strict`) un changement structurant sans mise à jour sous `specs/`.
- `release-blueprint.sh.tmpl` : squelette exécutable (`set -euo pipefail`, `--dry-run`) remplaçant les runbooks de déploiement en prose.
