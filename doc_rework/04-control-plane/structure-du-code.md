# Structure du code

Un module par sujet fonctionnel. Les pages restent minces : elles appellent un routeur tRPC, qui appelle la passerelle ou Prisma. Aucune logique de calcul côté SaaS.

## Arborescence

```text
control-plane/
├── app/
│   ├── (auth)/
│   │   ├── sign-in/ sign-up/ verify/ (code 2FA) verify-email/ forgot-password/ reset-password/
│   │   └── invitation/[id]/
│   ├── (app)/
│   │   ├── onboarding/                 créer l'organisation, ouvrir le tenant
│   │   ├── o/[slug]/
│   │   │   ├── page.tsx                Home
│   │   │   ├── reports/                liste, [id]/, [id]/print/
│   │   │   ├── assistant/
│   │   │   ├── sources/                liste, new/, [connectionId]/
│   │   │   ├── domains/                liste, [domain]/
│   │   │   ├── monitor/                vue, runs/[runId]/
│   │   │   └── settings/               organization/, members/, notifications/, danger/
│   │   └── admin/                      users/, organizations/, data-planes/, usage/, audit/
│   └── api/
│       ├── auth/[...all]/route.ts      Better Auth
│       ├── trpc/[trpc]/route.ts
│       ├── exports/pbip/route.ts       relais en flux du PBIP
│       ├── plane/events/route.ts       réception des événements signés
│       └── health/route.ts             santé de l'app pour la sonde : version, base joignable
├── server/
│   ├── env.ts                          variables validées par Zod au démarrage
│   ├── db.ts                           client Prisma
│   ├── auth.ts                         configuration Better Auth
│   ├── roles.ts                        rôles membres, planeRoleFor, gardes
│   ├── audit.ts                        écriture de l'audit
│   ├── log.ts                          journal JSON, trace_id du contexte, filtre de secrets
│   ├── trpc/
│   │   ├── init.ts                     procédures : public, connecté, organisation, admin plateforme
│   │   ├── context.ts
│   │   └── routers/                    account, organization, members, sources, domains,
│   │                                   reports, assistant, monitor, notifications, admin
│   ├── plane/
│   │   ├── gateway.ts                  interface PlaneGateway
│   │   ├── http.ts                     adaptateur HTTP
│   │   ├── fake.ts                     faux plane en mémoire
│   │   ├── token.ts                    jeton EdDSA
│   │   ├── errors.ts                   codes du plane → erreurs tRPC et messages
│   │   └── events.ts                   vérification et traitement des événements
│   └── notifications/
│       ├── rules.ts                    événement → destinataires et canaux
│       ├── send.ts                     notification interne et courriel
│       └── emails/                     gabarits React Email
├── components/
│   ├── ui/                             shadcn
│   ├── metric/                         MetricFigure, Citation, QualityBadge, FreshnessBadge
│   ├── reports/  domains/  sources/  monitor/  layout/
├── messages/                           en.json, fr.json
├── prisma/                             schema.prisma, migrations/, seed-atelier.ts
├── scripts/                            admin-role.ts (admin:grant, admin:revoke, audités),
│                                       migrate-from-v0.ts (reprise unique des comptes, R8)
├── instrumentation.ts                  Sentry serveur, erreurs attendues filtrées
├── tests/                              Vitest : unit/ (routeurs avec le faux plane, règles, jeton), contract/
├── e2e/                                Playwright : parcours nominal sur la recette
└── Dockerfile
```

## Règles

1. Une page serveur peut lire par un appel tRPC côté serveur ; une page client utilise les hooks tRPC. Pas de `fetch` direct vers le plane depuis un composant.
2. Seul `server/plane/` connaît l'URL du plane et signe des jetons. Seuls les routeurs l'appellent.
3. Toute procédure d'organisation charge l'organisation par `slug`, vérifie l'appartenance et le rôle, puis travaille avec `organization.tenantId`.
4. Tout chiffre affiché passe par `MetricFigure`, qui reçoit la valeur décimale en chaîne et la citation. Aucun `parseFloat` sur une valeur métier.
5. Aucun secret de source n'est écrit dans Prisma, les journaux, Sentry ou le cache de TanStack Query : les formulaires de secret envoient puis vident le champ.
6. Les libellés passent par `messages/`. L'interface est en anglais en v1 ; le français s'ajoute sans toucher aux composants.
7. Une mutation qui crée côté plane envoie une `Idempotency-Key` générée à l'ouverture du formulaire.

## Conventions

- Procédures tRPC nommées `module.verbe` : `sources.create`, `domains.sign`, `reports.data`.
- Entrées validées par Zod ; les schémas qui reflètent le plane sont générés depuis `contracts/ts`.
- `oxlint` et `oxfmt` pour le lint et le format (comme aujourd'hui), TypeScript strict.
- Fichiers de 300 lignes au plus en règle générale ; un dépassement se discute en revue.

## Taille visée

| Partie                     | Repère          |
| -------------------------- | --------------- |
| `server/`                  | ≤ 4 000 lignes  |
| `app/` + `components/`     | ≤ 12 000 lignes |
| Total, hors tests et `ui/` | ≈ 15 000 lignes |
