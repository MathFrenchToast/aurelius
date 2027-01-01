# Pack Stack : SPA & Tests E2E Navigateur

> Référence chargée à la demande pour les projets frontend SPA avec tests E2E navigateur.
> Pièges réels capitalisés en production — vise l'élimination des tests de complaisance.

## 1. Boucle Fermée (*Read → Mutate → Persist → Re-read*)
- Ne jamais s'arrêter à `toBeVisible()` ou à un toast UI de succès.
- Charger un état réaliste, effectuer une saisie utilisateur active, persister, recharger ou rouvrir la vue, et asserter la fidélité exacte des données restituées.
- **Chaînage Producteur → Consommateur** : produire la ressource via l'interface ou l'API amont puis la consommer bout-en-bout par l'acteur aval dans le même test.
- **Exemples nommés du ticket = assertions réelles** : chaque entité, règle ou scénario cité explicitement dans le ticket (ou ses commentaires) doit être prouvé sur le backend/BDD réel — jamais contourné par des compteurs dynamiques génériques.

## 2. Anti-Lien Mort (*Outbox-to-Click*)
- Pour tout flux émettant un e-mail/SMS avec lien d'action (invitation, activation, reset, téléchargement) :
  1. Capturer le message rendu dans l'outbox de test.
  2. Extraire l'attribut `href="..."` brut (sans reconstruire l'URL depuis un jeton DB ou JSON).
  3. Vérifier l'absence de placeholders non interpolés (`{{...}}`) et le domaine cible.
  4. Naviguer directement sur cette URL littérale jusqu'au bout du parcours.

## 3. Rôles Réels, Réseau & Contexte Navigateur
- **Zéro E2E SuperAdmin-only** : tester chaque parcours destiné à un rôle scopé connecté directement avec ce rôle dans un contexte vierge (avec rechargement complet).
- **Écouteur HTTP `403` / `5xx` obligatoire** : attacher un contrôle réseau sur les parcours nominaux et bannir les `.catch()` silencieux avalant des erreurs RBAC ou serveur.
- **Contexte navigateur non stérile** : couvrir aussi les états réels (tenant pré-sélectionné en stockage local, session existante, domaine personnalisé).
- **Purge DRY de session** : toute transition (`switchTenant`, `impersonate`, `logout`) passe par une fonction unique purgeant l'ensemble des stores/états scopés.
- **Couverture de tous les modes UI** : exercer chaque branche d'un sélecteur UI jusqu'à l'appel HTTP réel.
- **Parcours lecture seule complet** : pour un rôle *read-only*, exercer chaque bouton, sous-modale (ex. consultation) et état vide accessible à ce rôle afin de vérifier qu'aucun champ éditable ni CTA mort (`403`) ne subsiste.
- **Synchronisation des audits navigation / prod read-only** : lorsqu'un écran, un onglet ou un regroupement UI évolue, mettre à jour la suite d'audit global (ex. audit navigation read-only post-déploiement) en plus du test E2E dédié.
- **Régression par impact (E2E ciblés avant PR)** : sur toute modification ou durcissement d'un endpoint API, d'une garde ou d'un composant existant — même dans une PR « backend uniquement » — rechercher (`grep`) dans la suite E2E toutes les specs qui exercent cette route/vue et les exécuter contre la stack réelle avant de déclarer le ticket prêt.
- **Rendu HTML sûr (anti-XSS)** : ne jamais injecter de données utilisateur ou métier via `v-html`, `innerHTML` ou `document.write()` sans échappement/assainissement strict (privilégier les templates déclaratifs ou un rendu sandboxé).
