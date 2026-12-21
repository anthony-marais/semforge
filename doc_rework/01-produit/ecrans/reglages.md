# Réglages (Settings)

Organisation, membres, préférences personnelles, effacement.

## Onglets

| Onglet        | Pour qui                                  | Contenu                                                                                                       |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Profile       | chacun                                    | Nom, e-mail, mot de passe, passkeys, 2FA, sessions actives                                                    |
| Notifications | chacun                                    | Recevoir par courriel : échecs de rafraîchissement (owner, admin, integrator), nouvelle version signée (tous) |
| Organization  | owner, admin                              | Nom, slug, fuseau horaire, langue. En lecture : identifiant de tenant, data plane (nom, site)                 |
| Members       | owner, admin (les autres voient la liste) | Membres et rôles, invitations en attente, inviter, changer un rôle, retirer                                   |
| Danger zone   | owner                                     | Transférer la propriété ; supprimer l'organisation                                                            |

## Supprimer l'organisation

1. L'owner tape le slug pour confirmer.
2. Le control plane appelle `DELETE /v1/tenant` ; le plane supprime le préfixe de lac, les schémas Gold et les métadonnées, et garde une trace d'effacement (identifiant, date, auteur).
3. Le control plane supprime l'organisation, ses membres et ses invitations ; l'audit garde la ligne d'effacement.
4. Un courriel confirme à l'owner. Les sauvegardes expirent selon leur rétention ([sauvegarde et effacement](../../08-exploitation/sauvegarde-et-effacement.md)).

## Règles

- La 2FA est obligatoire pour owner et admin (ils signent).
- Une invitation expire après 7 jours.
- Changer le slug ne déplace aucune donnée : le tenant ne dépend pas du slug.

## Critères d'acceptation

- Après suppression, `GET /v1/tenant` avec un jeton de ce tenant répond `410 TENANT_ERASED` ; le préfixe de lac est vide ; les schémas `g_<tenant>__*` n'existent plus.
- Un `admin` ne peut pas retirer le dernier `owner`.
