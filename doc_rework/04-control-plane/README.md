# 04 — Control plane

L'application SaaS : comptes, organisations, membres, écrans, routage vers le bon data plane, notifications, audit, administration de la plateforme. Il ne possède aucune donnée de client : il demande au plane et affiche.

## Ce qu'il possède, ce qu'il ne possède pas

| Possède                                    | Ne possède pas                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| Utilisateurs, sessions, passkeys, 2FA      | Connexions, secrets des sources (ils transitent une fois, sans être stockés) |
| Organisations, membres, invitations, rôles | Packs, détection, définitions, signatures                                    |
| Le lien organisation → tenant → data plane | Runs, Bronze, Gold, chiffres                                                 |
| Notifications, préférences, audit          | Rapprochements d'identité                                                    |
| Écrans, messages, mise en forme            | Toute règle de calcul                                                        |

## Pile

| Pièce                         | Version     | Rôle                                                                                   |
| ----------------------------- | ----------- | -------------------------------------------------------------------------------------- |
| Next.js (App Router)          | 16.3        | Pages serveur et client, routes d'API                                                  |
| React                         | 19.3        | Interface                                                                              |
| tRPC                          | 11          | API interne, un routeur par module                                                     |
| TanStack Query                | 5           | Cache côté client des appels tRPC                                                      |
| Prisma                        | 7.10        | Base `control` (Postgres)                                                              |
| Better Auth                   | 1.7         | E-mail et mot de passe, vérification, passkey, 2FA, organisations, admin et usurpation |
| jose                          | 6           | Signature EdDSA des jetons du plane                                                    |
| Resend + React Email          | —           | Courriels transactionnels                                                              |
| Tailwind, shadcn/ui, Recharts | 4.3, —, 3.8 | Interface et graphiques                                                                |
| Zod                           | 4           | Validation des entrées tRPC                                                            |
| Sentry                        | optionnel   | Erreurs, si `SENTRY_DSN`                                                               |

Retirés : `stripe`, `ai`, `@ai-sdk/openai`, `fumadocs-core`, `@aws-sdk/client-s3` ([simplifications](simplifications.md)).

## Pages

- [Simplifications](simplifications.md) : ce qui part, pourquoi, quand le revoir.
- [Structure du code](structure-du-code.md) : arborescence, règles, conventions.
- [Modèle de données](modele-de-donnees.md) : schéma Prisma cible.
- [Passerelle vers le plane](passerelle-plane.md) : client typé, jeton, erreurs, faux plane, événements reçus.
- [Modules](modules/README.md) : un fichier par module fonctionnel.
