---
name: aurelius-review
description: Relire un diff en contexte vierge avant PR (étape 5 du workflow Aurelius) via 4 vérifications binaires adverses face au ticket, aux rôles/cas négatifs et à specs/domains/.
---

# Aurelius Review (Relecture en Contexte Vierge)

## Objectif
Éliminer le biais de confirmation après implémentation en confrontant le diff réel (idéalement via un sous-agent *read-only* au contexte vierge) au ticket, aux parcours complets par rôle et aux invariants de `specs/domains/`.

## Checklist Binaire (4 vérifications adverses)
1. **Traçabilité ticket & commentaires** : chaque exemple concret, entité, règle ou cas cité dans le ticket (et ses commentaires) est-il présent dans le code et prouvé par une assertion réelle (backend/BDD, pas uniquement mock ou compteur générique) ?
2. **Parcours complets par rôle (y compris lecture seule)** : chaque rôle concerné a-t-il été vérifié de bout en bout — boutons, sous-modales ouvertes (ex. `Consulter`), état vide (aucun CTA mort `403`), et double verrou UI + API ?
3. **Flux silencieux & existant (brownfield)** : les entrées asynchrones/silencieuses (seed, crons, refresh token, webhooks, workers), les données déjà en production (backfill) et la compatibilité N-1 sont-ils intacts ?
4. **Sobriété, garde-fous & specs vivantes** : solution simple (KISS/YAGNI), aucun contournement de garde-fou (`scripts/guardrails/`), et `specs/domains/` synchronisée si un invariant ou parcours a changé ?

## Verdict
- **PASS** : les 4 vérifications sont prouvées par des preuves factuelles (fichiers, lignes, résultats de tests).
- **CHANGES REQUIRED** : lister uniquement les écarts factuels bloquants avec fichier/ligne et preuve attendue.

## Règles
- Ne jamais approuver sur la seule foi d'un build ou de tests unitaires mockés.
- Rester concis et factuel : signaler les vrais manques fonctionnels/sécurité, pas du style cosmétique.
