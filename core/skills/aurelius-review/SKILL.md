---
name: aurelius-review
description: Relire un diff en contexte vierge avant PR (étape 5 du workflow Aurelius) via 5 vérifications binaires adverses face au ticket, aux frontières/sécurité, aux rôles et à specs/.
---

# Aurelius Review (Relecture en Contexte Vierge)

## Objectif
Éliminer le biais de confirmation après implémentation en confrontant le diff réel (idéalement via un sous-agent *read-only* au contexte vierge) au ticket, aux parcours complets par rôle et aux invariants de `specs/domains/`.

## Checklist Binaire (5 vérifications adverses)
1. **Traçabilité ticket & commentaires** : chaque exemple concret, entité, règle ou cas cité dans le ticket (et ses commentaires) est-il présent dans le code et prouvé par une assertion réelle (persistance/couche réelle, pas uniquement mock ou compteur générique) ?
2. **Parcours complets & cas négatifs** : chaque rôle ou profil concerné (y compris lecture seule / moindre privilège) a-t-il été vérifié de bout en bout — actions, sous-vues, état vide et rejets attendus — sans contournement possible côté serveur ?
3. **Flux silencieux & existant (brownfield)** : les entrées asynchrones/silencieuses (seed, crons, refresh, webhooks, workers), les données déjà en production (backfill) et la compatibilité N-1 sont-ils intacts ?
4. **Frontières, *fail-closed* & impact par composition** : toute entrée non fiable est-elle validée au runtime, toute garde ou transition critique en liste blanche *fail-closed* (jamais de liste noire), toute sortie en projection minimale, et toute logique sensible factorisée dans une primitive unique (`specs/architecture.md`) ? Si une donnée sensible est ajoutée à une structure ou un point d'entrée remplacé, les anciens consommateurs / anciens points d'entrée ont-ils été audités et nettoyés ?
5. **Sobriété, garde-fous & specs vivantes** : solution simple (KISS/YAGNI), aucun contournement de garde-fou (`scripts/guardrails/`), et `specs/` (`domains/`, `architecture.md`, `context-map.md`) synchronisée si un invariant, une frontière ou un parcours a changé ?

## Verdict
- **PASS** : les 5 vérifications sont prouvées par des preuves factuelles (fichiers, lignes, résultats de tests).
- **CHANGES REQUIRED** : lister uniquement les écarts factuels bloquants avec fichier/ligne et preuve attendue.

## Règles
- Ne jamais approuver sur la seule foi d'un build ou de tests unitaires mockés.
- Rester concis et factuel : signaler les vrais manques fonctionnels/sécurité, pas du style cosmétique.
