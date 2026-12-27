#!/usr/bin/env bash
# Aurelius V2 — Project Initializer & Updater
# Installs/updates the portable Aurelius V2 core into a target repository without
# overwriting user-customized AGENTS.md or specs/ files.
#
# Usage:
#   ./init-aurelius.sh <target-dir> [options]
#
# Options:
#   --tracker <github|ado|jira|local>      Ticket tracker mode (default: github)
#   --harnesses <list>                     Comma-separated: claude,codex,gemini (optional)
#   --packs <list>                         Comma-separated: ts-node-sql,spa-e2e,iac-gitops (optional)
#   --dry-run                              Show actions without modifying files
#   -h, --help                             Show this help message

set -euo pipefail

SOURCE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR=""
TRACKER="github"
HARNESSES=""
PACKS=""
DRY_RUN=false

usage() {
  sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tracker) TRACKER="${2:-}"; shift 2 ;;
    --harnesses) HARNESSES="${2:-}"; shift 2 ;;
    --packs) PACKS="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=true; shift ;;
    -h|--help) usage ;;
    -*) echo "Unknown option: $1" >&2; usage ;;
    *)
      if [[ -z "$TARGET_DIR" ]]; then
        TARGET_DIR="$1"
        shift
      else
        echo "Unexpected argument: $1" >&2
        usage
      fi
      ;;
  esac
done

[[ -n "$TARGET_DIR" ]] || usage

case "$TRACKER" in
  github) TRACKER_INFO="GitHub Issues (\`gh\`)" ;;
  ado)    TRACKER_INFO="Azure DevOps (\`az boards\`)" ;;
  jira)   TRACKER_INFO="Jira" ;;
  local)  TRACKER_INFO="Local Markdown (\`backlog/{TODO,WIP,DONE}\`)" ;;
  *) echo "Invalid --tracker '$TRACKER'. Expected: github, ado, jira, local." >&2; exit 2 ;;
esac

run() {
  if [[ "$DRY_RUN" == "true" ]]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

init_once() {
  local src="$1"
  local dest="$TARGET_DIR/$2"
  if [[ -f "$dest" ]]; then
    echo "  [skip]   $2 (already exists)"
  else
    echo "  [create] $2"
    run mkdir -p "$(dirname "$dest")"
    run cp "$src" "$dest"
  fi
}

sync_file() {
  local src="$1"
  local dest="$TARGET_DIR/$2"
  echo "  [sync]   $2"
  run mkdir -p "$(dirname "$dest")"
  run cp "$src" "$dest"
}

PROJECT_NAME="$(basename "$(cd "$(dirname "$TARGET_DIR")" 2>/dev/null && pwd || pwd)/$(basename "$TARGET_DIR")")"

echo "=== Aurelius V2 Setup ==="
echo "Source    : $SOURCE_DIR"
echo "Target    : $TARGET_DIR"
echo "Tracker   : $TRACKER"
echo "Harnesses : ${HARNESSES:-none (portable core only)}"
echo "Packs     : ${PACKS:-none}"
[[ "$DRY_RUN" == "true" ]] && echo "Mode      : DRY-RUN"
echo ""

run mkdir -p "$TARGET_DIR"

# 1. Core methodology skills (always synced, aurelius-* prefixed to avoid harness collisions)
echo "[1/5] Syncing Aurelius skills (.agents/skills/aurelius-*)..."
for skill_dir in "$SOURCE_DIR"/core/skills/aurelius-*; do
  [[ -d "$skill_dir" ]] || continue
  skill_name="$(basename "$skill_dir")"
  sync_file "$skill_dir/SKILL.md" ".agents/skills/$skill_name/SKILL.md"
done

# 2. Portable executable guardrails (always synced)
echo "[2/5] Syncing portable guardrails (scripts/guardrails/)..."
for guardrail in "$SOURCE_DIR"/core/guardrails/*; do
  [[ -f "$guardrail" ]] || continue
  g_name="$(basename "$guardrail")"
  sync_file "$guardrail" "scripts/guardrails/$g_name"
  if [[ "$DRY_RUN" != "true" ]]; then
    chmod +x "$TARGET_DIR/scripts/guardrails/$g_name"
  fi
done

# 3. Living Specs & optional local backlog (init once, never overwrite)
echo "[3/5] Initializing Living Specs (specs/)..."
init_once "$SOURCE_DIR/core/templates/specs/vision.md" "specs/vision.md"
init_once "$SOURCE_DIR/core/templates/specs/context-map.md" "specs/context-map.md"
init_once "$SOURCE_DIR/core/templates/specs/architecture.md" "specs/architecture.md"
init_once "$SOURCE_DIR/core/templates/specs/adr-template.md" "specs/adr/adr-template.md"
init_once "$SOURCE_DIR/core/templates/specs/domain-template.md" "specs/domains/domain-template.md"

if [[ "$TRACKER" == "local" ]]; then
  echo "  [setup]  backlog/{TODO,WIP,DONE} (local tracker)"
  run mkdir -p "$TARGET_DIR/backlog/TODO" "$TARGET_DIR/backlog/WIP" "$TARGET_DIR/backlog/DONE"
  init_once "$SOURCE_DIR/core/templates/backlog/ticket-template.md" "backlog/ticket-template.md"
fi

# 4. Optional stack packs
PACKS_INDEX=""
if [[ -n "$PACKS" ]]; then
  echo "[4/5] Syncing stack packs (specs/packs/)..."
  IFS=',' read -ra PACK_LIST <<< "$PACKS"
  PACK_LINKS=()
  for pack in "${PACK_LIST[@]}"; do
    pack="$(echo "$pack" | xargs)"
    [[ -n "$pack" ]] || continue
    pack_src="$SOURCE_DIR/packs/$pack/pack.md"
    if [[ ! -f "$pack_src" ]]; then
      echo "Error: Unknown pack '$pack'. Available: ts-node-sql, spa-e2e, iac-gitops." >&2
      exit 2
    fi
    sync_file "$pack_src" "specs/packs/$pack.md"
    PACK_LINKS+=("\`specs/packs/$pack.md\`")
  done
  if [[ ${#PACK_LINKS[@]} -gt 0 ]]; then
    PACKS_INDEX="- **Packs stack :** $(IFS=', '; echo "${PACK_LINKS[*]}")"
  fi
else
  echo "[4/5] No stack packs selected."
fi

# 5. Thin AGENTS.md (init once) & optional harness adapters
echo "[5/5] Initializing AGENTS.md & harness adapters..."
if [[ -f "$TARGET_DIR/AGENTS.md" ]]; then
  echo "  [skip]   AGENTS.md (already exists — run aurelius-adopt to trim/migrate)"
else
  echo "  [create] AGENTS.md"
  if [[ "$DRY_RUN" != "true" ]]; then
    python3 - "$SOURCE_DIR/core/templates/AGENTS.md.tmpl" "$TARGET_DIR/AGENTS.md" "$PROJECT_NAME" "$TRACKER_INFO" "$PACKS_INDEX" <<'PY'
import sys
tmpl_path, out_path, project_name, tracker_info, packs_index = sys.argv[1:6]
with open(tmpl_path, "r", encoding="utf-8") as f:
    content = f.read()
content = content.replace("{{PROJECT_NAME}}", project_name)
content = content.replace("{{TRACKER_INFO}}", tracker_info)
if packs_index:
    content = content.replace("{{PACKS_INDEX}}", packs_index)
else:
    content = content.replace("\n{{PACKS_INDEX}}\n", "\n").replace("{{PACKS_INDEX}}", "")
with open(out_path, "w", encoding="utf-8") as f:
    f.write(content)
PY
  fi
fi

if [[ -n "$HARNESSES" ]]; then
  IFS=',' read -ra HARNESS_LIST <<< "$HARNESSES"
  for h in "${HARNESS_LIST[@]}"; do
    h="$(echo "$h" | xargs)"
    case "$h" in
      claude)
        init_once "$SOURCE_DIR/adapters/claude/CLAUDE.md" "CLAUDE.md"
        ;;
      gemini)
        if [[ -f "$TARGET_DIR/.gemini/settings.json" ]]; then
          echo "  [skip]   .gemini/settings.json (already exists)"
          if ! grep -q '"AGENTS.md"' "$TARGET_DIR/.gemini/settings.json" 2>/dev/null; then
            echo "  [hint]   Add '\"context\": { \"fileName\": [\"AGENTS.md\"] }' to .gemini/settings.json"
          fi
        else
          init_once "$SOURCE_DIR/adapters/gemini/settings.json" ".gemini/settings.json"
        fi
        ;;
      codex)
        echo "  [ok]     codex (native support for AGENTS.md and .agents/skills/)"
        ;;
      "") ;;
      *)
        echo "Error: Unknown harness '$h'. Available: claude, codex, gemini." >&2
        exit 2
        ;;
    esac
  done
fi

echo ""
echo "Done! Next steps in $TARGET_DIR:"
echo "  1. Fill project commands & stack in AGENTS.md (keep < 120 lines / < 8 KB)."
echo "  2. Run: node scripts/guardrails/check-agents-md-budget.mjs"
echo "  3. Ask your agent to run 'aurelius-bootstrap' (new repo) or 'aurelius-adopt' (existing repo)."
