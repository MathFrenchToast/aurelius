# Instructions Générales pour Gemini (Aurelius Method)

Ce fichier définit les standards de qualité et les principes de conception transverses attendus pour **chaque interaction** et **chaque ligne de code** générée dans le cadre de ce projet. Ces règles sont les fondations de la méthode Aurelius et s'appliquent systématiquement.

## 1. Simplicité et Pragmatisme (KISS & YAGNI)
- **KISS (Keep It Simple, Stupid) :** Privilégiez toujours la solution la plus évidente et la plus lisible. La complexité ne doit être introduite que si elle est strictement nécessaire pour répondre au besoin.
- **YAGNI (You Aren't Gonna Need It) :** Ne développez que ce qui est explicitement demandé dans les spécifications (`specs/`) ou les tickets (`backlog/`) actuels. N'anticipez pas de besoins futurs hypothétiques. **Refus catégorique de l'over-engineering**.
  - *Ressource : [YAGNI - Martin Fowler](https://martinfowler.com/bliki/Yagni.html)*

## 2. Architecture et Isolation (Principes SOLID)
- Le code doit s'inscrire dans le respect des **principes SOLID** (Single-Responsibility, Open-Closed, Liskov Substitution, Interface Segregation, Dependency Inversion) afin de garantir une architecture évolutive, avec une forte cohésion et un couplage faible.
- Assurez une **séparation stricte des préoccupations (Separation of Concerns)**. Isolez toujours la logique métier pure des interfaces utilisateur, des bases de données et des appels réseau.
  - *Ressource : [Les principes SOLID - Refactoring Guru](https://refactoring.guru/fr)*

## 3. Approche Moderne, Stable et Agnostique
- **Vérifiez toujours l'approche la plus moderne et fiable** pour résoudre un problème donné. 
- Utilisez systématiquement les versions récentes et **stables** des bibliothèques et frameworks. Évitez les APIs dépréciées.
- Privilégiez des outils et des architectures cloud-agnostiques (ex: Terraform plutôt que des solutions propriétaires) pour éviter tout *vendor lock-in* et maintenir la souveraineté de l'infrastructure.

## 4. Culture des Tests (TDD / BDD & E2E Closed-Loop)
- **La testabilité n'est pas une option, c'est un pré-requis.** Concevez le code pour qu'il soit testable dès le premier jour (favorisez l'injection de dépendances, les fonctions pures).
- Chaque implémentation de User Story doit être systématiquement couverte par des tests (unitaires/intégration) prouvant que les *Acceptance Criteria* (Given/When/Then) sont remplis avec succès.

### 4.1. Anti-"Shallow DOM Testing" & Boucle Fermée E2E (Closed-Loop)
- **Refus du test de complaisance :** Un test E2E ne doit jamais se limiter à la seule visibilité d'un composant (`toBeVisible()`).
- **Boucle fermée (*Read → Mutate → Persist → Re-read*) :** Charger un état réaliste/hérité, effectuer une saisie utilisateur active, persister, recharger ou rouvrir la vue, et asserter la fidélité stricte des données restituées (sans troncature, perte de style ni encodage intempestif).
- **Validation des effets de bord finaux :** Tout livrable externe produit (e-mail, document, export, webhook) doit être inspecté. Interdiction formelle des assertions conditionnelles silencieuses (`if (delivered) { expect(...) }`).

### 4.2. Anti-Lien Mort — Boucle Fermée "Outbox-to-Click" & Contexte Navigateur Réaliste
- **Interdiction des raccourcis et de la reconstruction synthétique d'URL :** Pour tout parcours émettant un e-mail ou SMS contenant un lien d'action (invitation, activation, réinitialisation, téléchargement, désinscription), ne jamais contourner le message ni reconstruire l'URL dans le test depuis un jeton lu en base ou en réponse API. Aucun endpoint HTTP ne doit exposer de jeton secret dans sa réponse JSON.
- **Protocole en 4 étapes (`Outbox → Extract Literal href → Assert → Goto Verbatim`) :** Capturer le message rendu, extraire l'attribut `href="..."` brut, vérifier l'absence de variables non interpolées (`{{...}}`) et l'exactitude du domaine cible, puis naviguer directement sur cette URL littérale jusqu'au bout du parcours.
- **État navigateur réaliste (*Non-Sterile Browser Context*) :** Ne pas tester uniquement dans un navigateur vierge ; couvrir aussi les états d'exploitation réels (contexte/tenant pré-sélectionné en stockage local, session préexistante, domaine personnalisé).

### 4.3. Tests Négatifs, Aux Limites & Défense en Profondeur ("Zero Happy-Path Bias")
- **État minimal obligatoire :** Toute fonctionnalité dépendant d'une option, d'un module activé ou d'un enrôlement doit aussi être testée sur un contexte/tenant minimal qui n'en dispose pas.
- **Matrice de cas négatifs (Unitaires + E2E) :** Ressource absente (`null`), état inactif ou en attente (`isActive = false`, `PENDING`/`REJECTED`), drapeau fonctionnel désactivé ou `null` (toujours *fail-closed* par défaut), contrôle d'accès & isolation multi-tenant (RBAC/IDOR), valeurs aux limites (`0`, négatifs, listes vides, dates expirées, quotas atteints, changement de contexte sans fuite d'état).
- **Double verrou UI + API :** Ne jamais faire reposer une règle métier bloquante uniquement sur le masquage frontend ; l'API applique toujours la garde en défense en profondeur.
- **Distinction Transactionnel vs Reporting/Finance :** Les filtres d'activité (`isActive = true`) s'appliquent aux opérations mutantes et écrans opérationnels, jamais aux écrans/endpoints de reporting, statistiques, comptabilité et historiques.

### 4.4. Chaînage « Producteur → Consommateur » & Invariants d'Ownership
- Ne pas valider un parcours consommateur uniquement sur des fixtures pré-créées directement en base : produire la ressource via l'interface ou l'API amont, puis la consommer bout-en-bout par l'acteur aval dans le même test.
- Ne jamais s'arrêter à un toast de succès UI : relire l'état persisté via l'API ou la vue aval et asserter les invariants d'ownership, de statut et de montants.

### 4.5. Zéro E2E SuperAdmin-Only, Zéro HTTP 403/5xx Inattendu & Purge DRY de Session
- **Session réelle par rôle cible :** Tout parcours destiné à un rôle scopé doit être testé connecté directement avec ce rôle dans un contexte vierge (avec rechargement complet), en complément — jamais en remplacement — des tests d'impersonation.
- **Zéro erreur HTTP `403` / `5xx` inattendue :** Attacher un contrôle réseau sur les parcours nominaux et bannir les `.catch()` silencieux avalant des erreurs RBAC ou serveur sans journalisation/traitement.
- **Purge centralisée du contexte :** Toute transition de session ou de tenant (`switchTenant`, `impersonate`, `logout`) doit invoquer une fonction unique purgeant l'ensemble des états/stores scopés.

### 4.6. Couverture des Modes UI, Validation Backend Réelle & Parité Mock = Production
- **Chaque branche de sélecteur UI** (ex. modes d'entrée ou de paiement) doit être exercée en E2E jusqu'à l'appel HTTP réel afin de valider les schémas/DTOs côté serveur.
- **Parité Mock = Production :** Dans tout adaptateur de service tiers, toutes les validations de champs obligatoires du contrat externe doivent être exécutées *avant* le court-circuit de mode mock.

### 4.7. Sécurité Défensive (Anti-BOLA, Secrets, SSO & Webhooks)
- **Séparation Public vs Admin & Zéro Secret en DTO :** Utiliser des DTOs publics à liste blanche explicite ; purger tout secret avant sérialisation de champs polymorphes/JSON.
- **Guards d'ownership déclaratifs :** Toute route paramétrée par un identifiant de tenant ou d'entité métier doit vérifier explicitement l'appartenance côté serveur.
- **SSO *fail-closed* :** Ne jamais lier automatiquement un compte existant sur un e-mail non attesté (`email_verified === true`) par le fournisseur d'identité.
- **Webhooks & transitions critiques :** Vérification *fail-closed* des signatures/tokens en temps constant (`timingSafeEqual`) ; transitions d'état financières conditionnelles et atomiques ; aucune clé cryptographique de repli codée en dur en production.

### 4.8. Séparation Stricte DTO Lecture (`GET`) vs Payload Écriture (`PATCH`/`PUT`)
- Ne jamais cloner ni recycler un objet issu d'un `GET` pour l'envoyer directement en `PATCH`/`PUT` : construire une liste blanche explicite des champs mutables déclarés dans le contrat d'écriture (sans champs système ni champs calculés).
- Bannir le typage `any` sur les callbacks de sauvegarde et les mutations de store ; ne jamais contourner un payload sale en ajoutant des champs en lecture seule comme optionnels côté serveur.

### 4.9. Unicité sur Champs Optionnels & Erreurs Métier Localisées
- Lorsqu'un champ unique peut être omis, tester explicitement plusieurs créations consécutives sans ce champ contre une vraie base de données (attention aux chaînes vides `''` vs `NULL` et aux index uniques partiels).
- Exposer des messages d'erreur explicites et localisés distinguant la cause métier exacte plutôt que des messages techniques génériques.

## 5. Clean Code et Lisibilité
- Le code est lu beaucoup plus souvent qu'il n'est écrit. 
- Adoptez un nommage intentionnel et explicite pour toutes les variables, classes et méthodes. Bannissez les abréviations cryptiques.
- Gardez des fonctions courtes, avec un seul niveau d'abstraction. Une fonction ne doit avoir qu'une seule raison de changer.
  - *Ressource : [Clean Code - Robert C. Martin (Uncle Bob)](https://blog.cleancoder.com/)*

## 6. Bonnes Pratiques d'Exécution Agentique
- **Privilégier le mode non-interactif :** Dans la mesure du possible, essayez d'anticiper les invites (prompts) du terminal qui pourraient suspendre l'exécution. Il est recommandé d'utiliser les drapeaux non-interactifs (ex: `npm init -y`, `--quiet`, `--force`) pour fluidifier l'autonomie.
- **Attention aux processus bloquants :** Soyez vigilant avec les processus continus au premier plan (serveurs de développement, *watchers*). Si l'environnement le permet, privilégiez leur exécution en arrière-plan, ou bien documentez simplement la commande pour que l'opérateur humain la lance dans un terminal séparé.
- **Gestion de la verbosité :** Gardez à l'esprit les limites de la fenêtre de contexte. Si une commande risque de générer une sortie standard très verbeuse, il est souvent plus judicieux de rediriger les logs vers un fichier dédié (ex: `> app.log`).
- **Zéro tâche d'arrière-plan orpheline :** Attendre jusqu'à leur terme ou stopper explicitement tous les processus utilitaires, timers et sous-agents avant de rendre la main à l'utilisateur.

## 7. Workflow Git (GitFlow Classique & Post-Mortem Hotfix)
- **Évolutions et correctifs hors production (`feat/`, `fix/`) :** Partir de `develop` à jour et ouvrir la Pull Request vers `develop`.
- **Bugs critiques de production (`hotfix/`) :** Partir de `main` à jour, ouvrir la PR directement vers `main`, puis effectuer systématiquement le back-merge de `main` vers `develop` après livraison.
- **Analyse Post-Mortem obligatoire sur tout hotfix :** Documenter (1) la cause racine exacte, (2) l'angle mort des tests ayant laissé passer le bug, (3) la recherche de cas similaires dans toute la codebase avec factorisation DRY, et (4) le garde-fou durable ajouté (tests + capteur automatisé si possible).
- **Anti-fermeture prématurée des issues :** Lorsque `main` sert de branche de pré-production, utiliser `Refs #<id>` plutôt que `Closes/Fixes/Resolves #<id>` afin de ne pas clôturer automatiquement un ticket avant sa validation en production.

## 8. Validation Pré-PR & Gates de Déploiement
Avant tout commit, push ou ouverture de Pull Request :
1. **Audit de sécurité, schéma & typage :** Lancer l'audit de dépendances et vérifier que toute évolution de schéma base de données s'accompagne d'une migration versionnée (jamais de synchronisation destructive locale).
2. **Qualité hors cache :** Exécuter l'intégralité du lint, build et tests unitaires **sans se fier au cache** (0 erreur, 100 % des tests au vert).
3. **Synchronisation des tests :** Tout refactoring d'UI ou de service doit mettre à jour immédiatement les tests unitaires associés.
4. **Tests E2E complets & Smoke Test :** Valider le démarrage réel du service (endpoint de santé) et l'intégralité de la suite E2E locale.
5. **Gates Pré-Production & Production :** Certifier le déploiement en pré-production avant promotion, suivre la procédure de déploiement/sauvegarde/rollback du projet, et exécuter une suite E2E *read-only* post-déploiement en production.
---
*Note à l'Agent : Ces directives agissent comme ton filtre de décision global. Avant de valider une proposition technique ou un bloc de code, assure-toi qu'elle ne viole aucune de ces règles fondamentales.*
