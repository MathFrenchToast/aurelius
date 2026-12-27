# Adaptateur Gemini CLI / Antigravity CLI (optionnel, zéro duplication)

- Gemini CLI / Antigravity CLI lisent `AGENTS.md` (ou via `context.fileName: ["AGENTS.md"]` dans `.gemini/settings.json`) et `.agents/skills/`.
- Aucune instruction n'est dupliquée dans `.gemini/gemini.md`.
- Les garde-fous bloquants vivent dans `scripts/guardrails/` et en CI.
