# Domaine : <Nom du Domaine>

> Spec vivante (*Spec-Anchored*) du domaine. Garder ce fichier court, factuel et à jour.

## 1. Périmètre & Modèle
- **Responsabilité :** <Ce que gère ce domaine>
- **Entités / Données clés :** <Tables, agrégats, états principaux>

## 2. Invariants Métier (Ne jamais casser)
- <Règle métier 1 — ex. un compte non vérifié ne peut pas être lié automatiquement par SSO>
- <Règle métier 2>

## 3. Points d'Entrée & Cycle de Vie (y compris flux silencieux)
- **Interactifs (UI / API) :** <Endpoints, écrans>
- **Silencieux / Asynchrones :** <Refresh token, crons, webhooks, imports, workers>

## 4. Parcours UX Clés & États d'Erreur
- **Parcours nominal :** <Étapes clés>
- **États vides / dégradés / erreurs :** <Comportement attendu>

## 5. Sécurité, Rôles & Données Existantes
- **Permissions / Isolation :** <Qui peut lire/écrire quoi ; garde serveur obligatoire>
- **Contraintes brownfield / backfill :** <Points d'attention sur les données déjà en prod>
