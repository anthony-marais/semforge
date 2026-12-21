# Modèle de données

Base Postgres `control`, schéma Prisma unique. 13 modèles en v1, 2 de plus en v1.1. Conventions reprises : modèles en `PascalCase`, champs en `camelCase` avec `@map("snake_case")`, identifiants UUID, horodatages `timestamptz`.

## Better Auth (inchangés)

`User`, `Session`, `Account`, `Verification`, `Passkey`, `TwoFactor`. Champs propres à Semforge sur `User` : `role` (`user`, `admin`), `banned`, `banReason`, `banExpires`, `onboardingComplete`. Les relations vers les modèles retirés disparaissent.

## Organisation et membres

```prisma
enum MemberRole { owner admin integrator reader }
enum OrganizationStatus { provisioning active deleting }

model Organization {
  id          String             @id @default(uuid()) @db.Uuid
  tenantId    String             @unique @map("tenant_id")   // t + 11 [a-z0-9], immuable
  name        String
  slug        String             @unique
  timezone    String             @default("Europe/Paris")
  locale      String             @default("en")
  status      OrganizationStatus @default(provisioning)
  dataPlaneId String             @map("data_plane_id") @db.Uuid
  createdAt   DateTime           @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt   DateTime           @updatedAt @map("updated_at") @db.Timestamptz(6)
  dataPlane   DataPlane          @relation(fields: [dataPlaneId], references: [id])
  members     Member[]
  invitations Invitation[]
  @@map("organization")
}

model Member {
  id                String     @id @default(uuid()) @db.Uuid
  organizationId    String     @map("organization_id") @db.Uuid
  userId            String     @map("user_id") @db.Uuid
  role              MemberRole @default(reader)
  notificationPrefs Json       @default("{\"failures\": true, \"signatures\": true}") @map("notification_prefs")
  createdAt         DateTime   @default(now()) @map("created_at") @db.Timestamptz(6)
  @@unique([userId, organizationId])
  @@map("member")
}

model Invitation {
  id             String           @id @default(uuid()) @db.Uuid
  organizationId String           @map("organization_id") @db.Uuid
  email          String
  role           MemberRole
  status         InvitationStatus @default(pending)    // pending accepted revoked expired
  inviterId      String           @map("inviter_id") @db.Uuid
  expiresAt      DateTime         @map("expires_at") @db.Timestamptz(6)
  @@map("invitation")
}
```

- `tenantId` est généré à la création (`t` + 11 caractères tirés d'un générateur cryptographique) ; il n'est jamais modifiable, ni par l'API ni par l'admin.
- `status` : `provisioning` tant que `POST /v1/tenant` n'a pas répondu ; `active` ensuite ; `deleting` pendant la suppression.
- Les rôles `member`, `domainReferent`, `operator` deviennent `reader` à la migration des données existantes.

## Plateforme

```prisma
enum DataPlaneStatus { active disabled }

model DataPlane {
  id              String          @id @default(uuid()) @db.Uuid
  slug            String          @unique                  // atelier, eu-1
  name            String
  baseUrl         String          @map("base_url")
  site            String                                   // local, eu, fr, client-lan
  placement       String                                   // atelier, heberge, site-client
  eventsPublicKey String          @map("events_public_key") // clé Ed25519 qui signe les événements
  status          DataPlaneStatus @default(active)
  lastSeenAt      DateTime?       @map("last_seen_at") @db.Timestamptz(6)
  @@map("data_plane")
}

model PlaneEvent {
  eventId     String    @id @map("event_id") @db.Uuid    // dédoublonnage « au moins une fois »
  dataPlaneId String    @map("data_plane_id") @db.Uuid
  tenantId    String    @map("tenant_id")
  type        String
  receivedAt  DateTime  @default(now()) @map("received_at") @db.Timestamptz(6)
  @@index([tenantId, receivedAt])
  @@map("plane_event")
}
```

`PlaneEvent` garde l'identifiant et le type, pas la charge utile. Purge après 30 jours.

## Notifications et audit

```prisma
model Notification {
  id             String    @id @default(uuid()) @db.Uuid
  userId         String    @map("user_id") @db.Uuid
  organizationId String?   @map("organization_id") @db.Uuid
  eventId        String?   @map("event_id") @db.Uuid
  kind           String                                    // run_failed, draft_ready, signed, rolled_back, late
  title          String
  body           String
  actionUrl      String?   @map("action_url")
  emailedAt      DateTime? @map("emailed_at") @db.Timestamptz(6)
  readAt         DateTime? @map("read_at") @db.Timestamptz(6)
  createdAt      DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)
  @@index([userId, createdAt(sort: Desc)])
  @@index([organizationId, createdAt(sort: Desc)])
  @@map("notification")
}

model AuditEvent {
  id                 String   @id @default(uuid()) @db.Uuid
  organizationId     String?  @map("organization_id") @db.Uuid
  actorUserId        String?  @map("actor_user_id") @db.Uuid
  impersonatorUserId String?  @map("impersonator_user_id") @db.Uuid
  action             String                                // definition.sign, member.role_change, org.delete…
  targetType         String   @map("target_type")
  targetId           String   @map("target_id")
  result             String                                // ok, denied, error
  detail             Json     @default("{}")               // jamais de secret ni de donnée de client
  traceId            String?  @map("trace_id")
  createdAt          DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  @@index([organizationId, createdAt])
  @@map("audit_event")
}
```

Actions auditées en v1 : connexion de l'admin plateforme, début et fin d'usurpation, création et suppression d'organisation, invitation, changement de rôle, retrait de membre, transfert de propriété, création et suppression de connexion, remplacement de secret (sans le secret), activation de domaine, signature (version et empreinte), retour arrière, demande d'identifiants Power BI.

## v1.1

`ReportMailSubscription` (rapport, cadence, destinataires) et `MetricThresholdRule` (métrique, comparaison, seuil en **chaîne décimale**, rôles prévenus), repris des modèles actuels ; le seuil passe de `Float` à `Decimal`.

## Retirés

`AiChat`, `BillingEvent`, `CreditBalance`, `CreditDeductionFailure`, `CreditTransaction`, `Lead`, `Order`, `OrderItem`, `Subscription`, `SubscriptionItem`, `Source`, `PlatformSignature`, `OrganizationPack`, `PlatformLexicon`, `MatchContract`, `MatchPair`, `ReportPdfExport`, et les énumérations qui ne servaient qu'à eux. Raisons : [simplifications](simplifications.md).

## Migration des données actuelles

Une reconstruction repart d'une base vide ; seuls les comptes et les organisations des partenaires de conception sont repris par script (`scripts/migrate-from-v0.ts`) : utilisateurs, organisations (avec un `tenantId` neuf), membres avec la correspondance des rôles. Les données du plane, elles, sont rechargées depuis les sources.
