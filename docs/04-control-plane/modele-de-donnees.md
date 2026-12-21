# Modèle de données

Better Auth : User, Session, Account, Verification, Passkey, TwoFactor.

Semforge : `Organization` (`tenantId`, `dataPlaneId`, `status`, `timezone`, `locale`), `Member` (4 rôles), `Invitation`, `DataPlane`, `Notification`, `AuditEvent`, `PlaneEvent`.

Connexions, définitions et paires d’identité vivent dans le plane.

Retirés : leads, crédits, chat, billing SaaS, orders, sources Airbyte.
