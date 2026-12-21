# Rôles et droits

Quatre rôles membres au lieu de six. `domainReferent` et `operator` n'avaient pas d'écran à eux ; ils reviendront quand un écran les distinguera.

## Rôles membres

| Rôle         | Qui                                                   | Ce qu'il fait                                                            | Rôle plane |
| ------------ | ----------------------------------------------------- | ------------------------------------------------------------------------ | ---------- |
| `owner`      | Le fondateur ou la personne qui a créé l'organisation | Tout, plus la suppression de l'organisation et le transfert de propriété | `admin`    |
| `admin`      | Le CFO, le sponsor                                    | Signe, revient en arrière, gère les membres                              | `admin`    |
| `integrator` | L'analyste, le consultant de mise en route            | Branche, charge, active, lie, construit le brouillon, planifie           | `editor`   |
| `reader`     | Le board, les managers                                | Lit les rapports signés, demande à l'assistant, exporte en PDF           | `reader`   |

La correspondance vit à un seul endroit : `planeRoleFor(memberRole)` dans le control plane. Le plane ne connaît que ses trois rôles.

## Matrice

| Action                                                          | owner | admin | integrator | reader |
| --------------------------------------------------------------- | :---: | :---: | :--------: | :----: |
| Lire un rapport signé, poser une question, exporter le PDF      |   ✓   |   ✓   |     ✓      |   ✓    |
| Voir sources, runs, surveillance                                |   ✓   |   ✓   |     ✓      |        |
| Brancher, modifier, supprimer une source ; lancer un chargement |   ✓   |   ✓   |     ✓      |        |
| Activer un domaine, lier les entrées, planifier                 |   ✓   |   ✓   |     ✓      |        |
| Modifier le brouillon, le construire, lire ses chiffres         |   ✓   |   ✓   |     ✓      |        |
| Télécharger le PBIP                                             |   ✓   |   ✓   |     ✓      |        |
| **Signer** une définition                                       |   ✓   |   ✓   |            |        |
| Revenir au lot précédent                                        |   ✓   |   ✓   |            |        |
| Inviter, changer un rôle, retirer un membre                     |   ✓   |  ✓ ¹  |            |        |
| Modifier les réglages de l'organisation                         |   ✓   |   ✓   |            |        |
| Supprimer l'organisation (efface le tenant)                     |   ✓   |       |            |        |
| Transférer la propriété                                         |   ✓   |       |            |        |

¹ Un `admin` ne modifie ni ne retire un `owner`. Une organisation garde toujours au moins un `owner`.

## Droits côté plane

Le plane applique sa propre matrice à partir du rôle du jeton ([droits du plane](../03-data-plane/socle/authentification-et-droits.md)). Le control plane masque les boutons ; le plane refuse. Les deux vérifications existent : la première pour l'ergonomie, la seconde pour la sécurité.

## Admin plateforme

L'opérateur Semforge (`user.role = admin`) n'est membre d'aucune organisation par défaut.

- Il liste les utilisateurs et les organisations, bannit un compte, enregistre un data plane.
- Il peut **se faire passer pour** un utilisateur, pour le support. L'écran affiche un bandeau permanent ; l'audit écrit les deux identités ; le jeton du plane porte `act` = l'admin.
- Il ne signe jamais à la place d'un client : la signature est refusée pendant une usurpation.

## Plus tard

- Quatre-yeux configurable : celui qui a préparé le brouillon ne peut pas le signer seul.
- Rôle référent de domaine, si un client veut séparer « proposer » et « signer » par domaine.
