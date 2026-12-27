# Adaptateur Claude Code (optionnel, zéro duplication)

- `CLAUDE.md` importe directement `@AGENTS.md` (1 seule ligne, aucune instruction dupliquée).
- Claude Code découvre les skills dans `.agents/skills/` (ou via un lien symbolique `.claude/skills -> ../.agents/skills` si nécessaire selon la version).
- Les garde-fous bloquants restent dans `scripts/guardrails/` et en CI. Un hook local `PreToolUse` dans `.claude/settings.json` peut être ajouté en option pour un retour *fail-fast* sans remplacer la CI.
