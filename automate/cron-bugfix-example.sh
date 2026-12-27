#!/usr/bin/env bash
# Exemple de cron autonome de triage/correction de bugs (Aurelius V2)
# - Sélectionne les issues GitHub ouvertes avec label `bug` sans PR ni label de blocage.
# - Lance l'agent de votre choix (Claude Code, Codex, Gemini, Antigravity...) en mode autonome.
# - L'étape 2 de AGENTS.md agit comme disjoncteur : si le bug est ambigu, l'agent commente
#   l'issue + pose `needs-clarification` et s'arrête sans ouvrir de PR bancale.
#
# Pré-requis : `gh` authentifié, dépôt git propre, commande agent CLI dans AGENT_CMD.

set -euo pipefail

REPO_DIR="${REPO_DIR:-$(pwd)}"
BASE_BRANCH="${BASE_BRANCH:-main}"
AGENT_CMD="${AGENT_CMD:-echo 'Définir AGENT_CMD (ex: claude -p, codex exec, gemini -p)'}"
MAX_ISSUES="${MAX_ISSUES:-3}"

cd "$REPO_DIR"
git fetch origin "$BASE_BRANCH" --quiet

# Récupérer les issues `bug` ouvertes sans `needs-clarification` ni `agent-blocked` ni `in-progress`
ISSUE_NUMBERS=$(gh issue list \
  --state open \
  --label bug \
  --limit "$MAX_ISSUES" \
  --json number,labels \
  --jq '.[] | select(([.labels[].name] | any(. == "needs-clarification" or . == "agent-blocked" or . == "in-progress")) | not) | .number')

if [[ -z "$ISSUE_NUMBERS" ]]; then
  echo "[cron-bugfix] Aucune issue bug éligible."
  exit 0
fi

for ISSUE in $ISSUE_NUMBERS; do
  # Ignorer si une PR ouverte référence déjà l'issue
  EXISTING_PR=$(gh pr list --state open --search "#${ISSUE}" --json number --jq 'length')
  if [[ "$EXISTING_PR" -gt 0 ]]; then
    echo "[cron-bugfix] Issue #${ISSUE} déjà couverte par une PR ouverte, ignorée."
    continue
  fi

  echo "[cron-bugfix] Traitement autonome de l'issue #${ISSUE}..."
  WORKTREE="/tmp/aurelius-fix-${ISSUE}"
  BRANCH="fix/${ISSUE}-auto"

  git worktree remove --force "$WORKTREE" 2>/dev/null || true
  git worktree add -B "$BRANCH" "$WORKTREE" "origin/${BASE_BRANCH}"

  PROMPT="Mode autonome (cron bugfix). Prends l'issue GitHub #${ISSUE} en suivant AGENTS.md.
- Étape 2 (Préparer/Ready) obligatoire en premier : lis specs/context-map.md et le domaine concerné, vérifie les 4 points.
- Si le bug est ambigu, non reproductible ou implique un choix métier/données/sécu non tranché : NE CODE PAS. Poste un commentaire structuré sur #${ISSUE} avec ton diagnostic et tes questions, ajoute le label 'needs-clarification', et arrête-toi.
- Si le bug est clair et reproductible : écris d'abord un test de non-régression qui échoue, applique le correctif minimal, lance tous les garde-fous et tests, fais une revue en contexte vierge, synchronise specs/ si nécessaire, puis ouvre une PR vers ${BASE_BRANCH}."

  (
    cd "$WORKTREE"
    eval "$AGENT_CMD \"\$PROMPT\""
  ) || echo "[cron-bugfix] Fin avec erreur sur #${ISSUE} (voir logs)."

  git worktree remove --force "$WORKTREE" 2>/dev/null || true
done
