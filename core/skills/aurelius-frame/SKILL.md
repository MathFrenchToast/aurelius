---
name: aurelius-frame
description: Cadrer une nouvelle Epic, fonctionnalité structurante ou refonte (étape 1 du workflow Aurelius) : clarifier les ambiguïtés, poser les règles métier/UX dans specs/domains/, rédiger un ADR si choix d'architecture, puis découper en tickets testables.
---

# Aurelius Frame (Cadrage d'Epic ou Refonte)

## Quand l'utiliser
Uniquement pour un sujet structurant (nouvelle fonctionnalité majeure, nouveau domaine, refonte, changement de modèle de données ou d'architecture). Inutile pour un petit ticket ou un bug isolé.

## Procédure
1. **Lire le contexte existant** : `specs/vision.md`, `specs/context-map.md`, `specs/architecture.md` et les `specs/domains/<domaine>.md` impactés.
2. **Détecter les ambiguïtés avant de proposer** :
   - Vérifier les 4 angles critiques : cycle de vie complet (dont flux silencieux/asynchrones), impact sur les données existantes (backfill / compatibilité N-1), permissions/isolation/cas négatifs, et critères de succès mesurables.
   - Si des choix métier ou UX restent ouverts, poser **des questions courtes et ciblées** et attendre les réponses avant de figer la spec.
3. **Mettre à jour la vérité vivante (`specs/`)** :
   - Mettre à jour `specs/vision.md` si l'Epic fait évoluer le périmètre produit, les cibles ou les non-objectifs.
   - Mettre à jour `specs/architecture.md` si l'Epic introduit ou modifie une frontière de confiance, une donnée sensible ou une primitive centralisée (et prévoir dès le découpage l'audit des consommateurs existants et le nettoyage des anciens points d'entrée).
   - Créer ou enrichir `specs/domains/<domaine>.md` (invariants métier, points d'entrée, parcours UX, états d'erreur, sécurité).
   - Mettre à jour `specs/context-map.md` si un nouveau domaine est créé.
   - Si une décision d'architecture durable est prise, créer `specs/adr/ADR-NNN-<slug>.md`.
4. **Découper en tickets livrables et testables** (dans le tracker configuré : GitHub, ADO, Jira ou `backlog/TODO/`) :
   - Chaque ticket est atomique, avec des critères d'acceptation vérifiables (`Given / When / Then`) incluant au moins un cas négatif ou de sécurité.

## Règles
- Refuser de deviner une règle métier critique : toujours poser la question.
- Garder chaque spec domaine concise (< 150 lignes) et orientée invariants plutôt que prose romancée.
