# Rôles V2

Les quatre rôles v1 restent. Leurs droits s’étendent.

| Rôle              | Peut                                                                                                                           | Ne peut pas                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| `owner` / `admin` | Signer, rollback, activer un pack, voir l’atelier. Plus tard : relier le provider Git                                          | Faire produire un chiffre par l’IA |
| `integrator`      | Connecter, lire l’ontologie, mapper, lier, builder le brouillon, ouvrir l’atelier. Plus tard : commit et pull Git du brouillon | Signer, publier le live            |
| `reader`          | Lire le signé, rapports, assistant. Plus tard : tag et SHA Git de la version signée                                            | Sources, brouillon, atelier, SQL   |

Correspondance plane : `admin` / `editor` / `reader`. Le jeton porte le rôle. Le modèle ne choisit jamais l’acteur.

Hors atelier, owner et admin signent avec 2FA. En atelier, la règle v1 reste jusqu’à une décision d’exploitation V2.
