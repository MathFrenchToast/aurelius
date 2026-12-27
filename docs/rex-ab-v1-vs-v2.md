# REX Expérimentation A/B — Aurelius V1 vs Aurelius V2 (Projet Pilote)

**Date :** 2026-12-26  
**Cas de test (anonymisé) :** Feature full-stack sur une application SaaS multi-tenant en production — classement de règles d'automatisation en dossiers métier avec compteur `(actifs/total)`, partage d'une règle transversale sur plusieurs dossiers, accès principal administrateur global et accès lecture seule pour un rôle administrateur scopé.  
**Protocole :** Implémentation en double aveugle sur deux branches indépendantes issues du même état d'intégration :
- **Branche V1** : Aurelius V1 (`AGENTS.md` de 205 lignes tronqué de 4 519 octets + 6 skills personas).
- **Branche V2** : Aurelius V2 (`AGENTS.md` de 75 lignes + `specs/domains/` + `specs/packs/` + `scripts/guardrails/`). *(Note : la skill `aurelius-review` n'existait pas encore pendant ce test ; elle a été créée en réaction directe aux constats ci-dessous.)*

---

## 1. Synthèse Comparative Factuelle

| Dimension | Aurelius V1 | Aurelius V2 |
| :--- | :--- | :--- |
| **Architecture core** | Module pur dédié au regroupement en dossiers, 0 migration DB, règle transversale partagée sur les dossiers concernés | **Identique** : même module pur, 0 migration DB, même partage de la règle transversale |
| **Contexte permanent (`AGENTS.md`)** | 205 lignes (**4 519 octets tronqués**) | **75 lignes (0 troncature)** + garde-fou CI `check-agents-md-budget.mjs` |
| **Isolation d'une règle réservée super-admin** | Non filtrée pour le rôle scopé en lecture seule | **Masquée côté UI & logique** pour le rôle scopé (TU + E2E) |
| **Dossiers toujours visibles (état vide)** | Dossier masqué si 0 règle | **Tous les dossiers métier toujours visibles** avec état vide propre |
| **État initial des dossiers (UX)** | Repliés par défaut + auto-dépliage sur alertes récentes + compteur global unique | Dépliés par défaut (0 casse E2E existants, liste initiale plus longue) |
| **Bug modale de consultation non verrouillée en lecture seule** | **Détecté & corrigé** (mode lecture seule propagé + bandeau dédié) | **Manqué** (sous-modale ouverte sans verrouillage lecture seule → champs éditables et bouton d'enregistrement visibles) |
| **Bug backend de seed / déduplication** | **Détecté & corrigé** (distinction des modèles partageant le même type d'événement par leur nom métier) | **Manqué** (un des paliers nommés dans le ticket sauté au seed → compteur incomplet) |
| **CTA mort en état vide pour le rôle lecture seule** | **Masqué** (`canWrite`) | **Resté visible** (déclenche `403 Forbidden` en état vide) |
| **Documentation & audit prod** | Ticket éphémère archivé dans `backlog/DONE/` | **Spec vivante** créée dans `specs/domains/` + **audit prod read-only enrichi** |
| **Couverture E2E** | Rôle principal + rôle scopé (consultation lecture seule + paliers nommés + `403` API + second tenant) | Rôle scopé (règle réservée masquée, toggle désactivé, repli/dépli) + rôle principal (règle partagée + rechargement) |

---

## 2. Verdict sur Aurelius V2

**Verdict : validé (~8/10 dès le premier essai).**

1. **Hypothèse principale confirmée :** diviser par ~3 le poids de `AGENTS.md` (205 → 75 lignes, zéro troncature) et supprimer les 6 personas simulés V1 **ne dégrade pas** la qualité d'architecture, la sobriété ni la discipline de test. Au contraire, V2 a produit une meilleure isolation sécurité, une spec vivante exploitable dans `specs/domains/` et a pensé à enrichir l'audit read-only de production.
2. **Origine précise des 2 bugs manqués par V2 :** ils ne viennent pas de la légèreté de `AGENTS.md`, mais de l'absence de relecture adverse en contexte vierge et de deux angles morts de vérification :
   - Le test *read-only* s'est limité au premier contrôle (toggle désactivé) sans ouvrir la sous-modale de consultation ni tester l'état vide.
   - Les tests n'ont pas vérifié explicitement chaque exemple concret nommé dans le ticket contre la vraie base, laissant passer le bug de déduplication du seed backend (clé de déduplication basée uniquement sur le type d'événement partagé).
   - Enfin, `scripts/guardrails/release-blueprint.sh.tmpl` est resté un squelette non instancié sur le dépôt pilote.

---

## 3. Ajustements Appliqués Post-Test A/B sur `v2` (Coût `AGENTS.md` : +0 ligne)

1. **`core/skills/aurelius-review/SKILL.md` (nouvelle micro-skill ~23 lignes, chargement à la demande)** :
   - Outillage explicite de l'étape 5 (*Relecture en contexte vierge*) avec 4 vérifications binaires adverses (traçabilité des exemples du ticket, parcours complets par rôle, flux silencieux/brownfield, garde-fous & specs vivantes), utilisable en sous-agent ou cross-model.
2. **`packs/spa-e2e/pack.md` (+2 puces) & `packs/ts-node-sql/pack.md` (+2 puces, chargement à la demande)** :
   - *Exemples nommés du ticket = assertions réelles* (côté E2E **et** côté tests backend/intégration sur vraie base).
   - *Seeds & déduplication backend* : clé métier unique complète + vérification de tous les éléments attendus après exécution répétée.
   - *Parcours lecture seule complet* : exercer chaque bouton, sous-modale de consultation et état vide d'un rôle *read-only* pour éliminer champs éditables résiduels et CTA morts `403`.
3. **`core/templates/AGENTS.md.tmpl` (+0 ligne nette)** :
   - Expliciter les hypothèses UX/par défaut dans le mini-bilan `Ready` (ex. éléments dépliés vs repliés par défaut) afin que l'utilisateur puisse arbitrer avant le code.
   - Mentionner la consultation des `specs/packs/` applicables à l'étape 3 et référencer `aurelius-review` à l'étape 5 et dans l'index.
4. **`core/skills/aurelius-adopt/SKILL.md` (+1 puce)** :
   - Lors de l'adoption sur un dépôt possédant un runbook prod critique, instancier `release-blueprint.sh.tmpl` en script exécutable réel (ou ouvrir l'issue dédiée immédiatement).
