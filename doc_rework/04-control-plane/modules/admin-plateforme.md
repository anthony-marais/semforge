# Admin plateforme

Routeur `admin`, procédures `platformAdminProcedure`. Écran [admin plateforme](../../01-produit/ecrans/admin-plateforme.md).

## Procédures

| Procédure                                                                           | Fait                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users.list`, `users.ban`, `users.unban`                                            | Liste et bannissement (Better Auth admin)                                                                                                                                                                                                     |
| `users.impersonate`, `users.stopImpersonating`                                      | Usurpation pour le support ; audit au début et à la fin                                                                                                                                                                                       |
| `organizations.list`, `organizations.get`                                           | Organisation, tenant, plane, membres, état ; domaines signés et dernier lot via `GET /v1/status`                                                                                                                                              |
| `organizations.retryProvisioning`                                                   | Relance `tenant.open` pour une organisation en `provisioning`                                                                                                                                                                                 |
| `dataPlanes.list`, `dataPlanes.register`, `dataPlanes.update`, `dataPlanes.disable` | Registre des planes ; enregistrement avec `slug`, `name`, `baseUrl`, `site`, `placement`, `eventsPublicKey`. `update` change l'adresse ou la clé des événements ([rotation](../../08-exploitation/secrets-et-cles.md#rotation))               |
| `dataPlanes.health`                                                                 | `GET /healthz` du plane, version et placement                                                                                                                                                                                                 |
| `usage`                                                                             | Pour chaque organisation, `GET /v1/usage` avec un jeton de support ; export CSV                                                                                                                                                               |
| `audit`                                                                             | `AuditEvent`, filtres organisation, acteur, action, période ; export JSON, dont la liste des effacements qu'attend `plane-admin replay-erasures` ([restaurer un plane](../../08-exploitation/sauvegarde-et-effacement.md#restaurer-un-plane)) |

## Jeton de support

Pour lire l'usage ou l'état d'un tenant sans en être membre, le control plane signe un jeton avec `sub` = `act` = l'admin plateforme et `role` = `admin`. Le plane n'accepte que les lectures avec un tel jeton ([jwt](../../06-contrats/jwt.md#trois-formes)) ; chaque lecture de support est auditée.

## Règles

- La 2FA est obligatoire pour un admin plateforme ; sans elle, l'espace admin est fermé.
- Aucun écran ne donne le rôle admin. Il se pose en ligne de commande sur la machine du control plane, après l'inscription de la personne : `npm run admin:grant -- <email>` (et `admin:revoke`). La commande écrit une ligne d'audit.
- L'admin plateforme n'est membre d'aucune organisation par défaut et n'apparaît pas dans les listes de membres.
- Désactiver un plane qui porte des organisations actives est refusé.

## Tests

- Un utilisateur sans rôle admin reçoit `FORBIDDEN` sur chaque procédure `admin.*`.
- Pendant une usurpation, la bannière est présente sur chaque page et `domains.sign` est refusé.
- `dataPlanes.register` refuse une clé publique invalide et une URL sans HTTPS hors atelier.
