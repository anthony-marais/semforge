# Surveillance (Monitor)

Savoir ce qui a tourné, ce qui a échoué et pourquoi, et si les chiffres sont frais. Un seul écran remplace Monitor, Health et Alerts.

## Pour qui

owner, admin, integrator.

## Contenu

| Bloc                 | Contenu                                                                                                                                                                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Freshness            | Par domaine : heure du lot en ligne, âge, prochain rafraîchissement prévu, état (`fresh`, `late`, `stale`, `manual`, définis dans le [statut du plane](../../03-data-plane/statut-et-lignage/README.md#fraîcheur)). Retard = âge supérieur à deux fois la cadence |
| Runs                 | Tous les runs du tenant : type (`load`, `build`), cible, connexion ou domaine, statut, début, durée, lignes, code d'erreur. Filtres par type, statut, connexion, domaine, période                                                                                 |
| Run detail           | Étapes avec durée (`connect`, `extract`, `land`, `gate` ou `prepare`, `dbt`, `export`, `publish`), journal du run, code d'erreur avec son message et son action, tentatives, identifiant de trace à transmettre au support                                        |
| Notifications        | Les notifications émises pour ce tenant (échec, signature, retour arrière) et à qui                                                                                                                                                                               |
| Usage (owner, admin) | Runs, temps de calcul, volume du lac et requêtes, par jour sur 30 jours                                                                                                                                                                                           |

## Actions

- **Retry** sur un run en échec transitoire épuisé.
- **Cancel** sur un run `queued` ou `running`.
- Copier l'identifiant de trace.

## Règles

- Un échec permanent (`SOURCE_AUTH_FAILED`, `TEST_BLOCKING_FAILED`…) n'a pas de bouton Retry : il faut corriger d'abord, l'écran dit quoi.
- Le journal d'un run ne contient jamais de secret ni de ligne de donnée.

## Critères d'acceptation

- Couper la base de la recette pendant un chargement : le run passe en `failed` avec `SOURCE_UNREACHABLE` après ses tentatives, une notification part, le lot en ligne ne change pas.
- La liste des runs reste sous une seconde avec 10 000 runs dans le tenant (pagination par curseur).
