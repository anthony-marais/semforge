# Rôles V2

Les quatre rôles v1 restent. Leurs droits s’étendent.

| Rôle              | Peut                                                                        | Ne peut pas                        |
| ----------------- | --------------------------------------------------------------------------- | ---------------------------------- |
| `owner` / `admin` | Signer, rollback, activer un pack, voir l’atelier                           | Faire produire un chiffre par l’IA |
| `integrator`      | Connecter, lancer l’ontologie, lier, builder le brouillon, ouvrir l’atelier | Signer, publier le live            |
| `reader`          | Lire le signé, rapports, assistant                                          | Sources, brouillon, atelier, SQL   |

Correspondance plane : `admin` / `editor` / `reader`. Le jeton porte le rôle. Le modèle ne choisit jamais l’acteur.

Hors atelier, owner et admin signent avec 2FA. En atelier, la règle v1 reste jusqu’à une décision d’exploitation V2.
