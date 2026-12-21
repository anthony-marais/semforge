# Modules du control plane

Un module = un routeur tRPC, ses écrans, ses appels au plane. Les modules ne s'appellent pas entre eux, sauf par `server/roles.ts`, `server/audit.ts` et `server/notifications/`.

| Module                      | Routeur(s)                           | Écrans                         | Appels au plane                                                  | Doc                                                           |
| --------------------------- | ------------------------------------ | ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------- |
| Comptes et organisations    | `account`, `organization`, `members` | `(auth)`, onboarding, settings | `tenant.open`, `tenant.read`, `tenant.erase`                     | [auth et organisations](auth-et-organisations.md)             |
| Sources                     | `sources`                            | sources                        | `catalog.connectors`, `connections.*`, `runs.create` (`load`)    | [sources](sources.md)                                         |
| Domaines et signature       | `domains`                            | domains                        | `domains.*`, `runs.create` (`build`, `refresh`), `metrics.query` | [domaines et signature](domaines-et-signature.md)             |
| Lecture et exports          | `reports`                            | home, reports, print           | `reports.*`, `status.get`, `exports.*`                           | [lecture et exports](lecture-et-exports.md)                   |
| Assistant                   | `assistant`                          | assistant                      | `assistant.ask`, `catalog.packs`                                 | [assistant](assistant.md)                                     |
| Surveillance                | `monitor`                            | monitor                        | `status.get`, `runs.*`, `status.usage`                           | [surveillance](surveillance.md)                               |
| Notifications et événements | `notifications`                      | cloche, settings/notifications | aucun : reçoit les événements                                    | [notifications et événements](notifications-et-evenements.md) |
| Admin plateforme            | `admin`                              | admin                          | `/healthz`, `tenant.open`, `status.usage`                        | [admin plateforme](admin-plateforme.md)                       |

## Procédures communes

| Procédure                | Garantit                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `publicProcedure`        | Rien ; pages d'authentification                                                                                          |
| `authedProcedure`        | Session valide, compte non banni                                                                                         |
| `orgProcedure(minRole)`  | Membre de l'organisation du `slug`, rôle suffisant, organisation `active` ; fournit `ctx.org`, `ctx.member`, `ctx.plane` |
| `platformAdminProcedure` | `user.role = admin`                                                                                                      |

`ctx.plane` est la passerelle liée au tenant de l'organisation et au rôle plane du membre ([passerelle](../passerelle-plane.md)).

## Rôle minimal par module

| Module             | Lecture             | Écriture                                                           |
| ------------------ | ------------------- | ------------------------------------------------------------------ |
| Sources            | `integrator`        | `integrator`                                                       |
| Domaines           | `integrator`        | `integrator` ; signature et retour arrière : `admin`               |
| Lecture et exports | `reader`            | PBIP : `integrator` ; identifiants Power BI : `admin`              |
| Assistant          | `reader`            | —                                                                  |
| Surveillance       | `integrator`        | Relance, annulation : `integrator` ; usage : `admin`               |
| Réglages           | `reader` (sa fiche) | Organisation, membres : `admin` ; suppression, transfert : `owner` |

L'ordre des rôles est `reader` < `integrator` < `admin` < `owner`. Matrice complète : [rôles et droits](../../01-produit/roles-et-droits.md).
