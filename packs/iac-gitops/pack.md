# Pack Stack : IaC, Déploiement & GitOps

> Référence chargée à la demande pour les dépôts d'infrastructure, Kubernetes/GitOps ou déploiement continu.

## 1. Principe : Blueprint Exécutable > Prose
- Une procédure de mise en production documentée uniquement en Markdown n'est pas une garantie.
- Encapsuler toute promotion de production dans un script exécutable (`set -euo pipefail`, basé sur `scripts/guardrails/release-blueprint.sh.tmpl`) couplé aux protections d'environnement CI/CD (*Required Reviewers*).

## 2. Séquence Minimale de Mise en Production
1. **Pré-contrôles** : arbre Git propre, CI verte sur l'artefact immuable promu, garde-fous migrations validés.
2. **Baseline** : relever l'état et la révision en cours avant changement.
3. **Sauvegardes vérifiées (bloquant)** : dump logique avec vérification d'intégrité/checksum + snapshot volume confirmé prêt.
4. **Promotion** : promouvoir l'image/artefact immuable (jamais de rebuild ad hoc pour la prod).
5. **Convergence & parité** : vérifier succès des jobs de migration et convergence de la version attendue.
6. **Vérification post-déploiement** : exécuter la suite smoke/E2E *read-only* automatisée contre la production.

## 3. Hygiène GitFlow & Tickets
- Si `main` sert de branche de pré-production, utiliser `Refs #<id>` plutôt que `Closes/Fixes #<id>` dans les PR pour éviter la clôture prématurée des tickets avant validation en prod.
- Après un hotfix mergé sur `main`, effectuer systématiquement le back-merge vers la branche d'intégration (`develop`).
