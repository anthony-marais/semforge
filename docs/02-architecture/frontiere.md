# Frontière control / data

Le control plane garde : comptes, organisations, membres, routage vers le plane, notifications, audit.

Le data plane possède : connexions et secrets, packs, liaisons, définitions, Bronze, Gold, identités, runs.

Le SaaS n’a ni `PLANE_API_KEY` ni accès S3 au lac. Chaque appel porte un JWT. Le plane ne connaît pas les rôles d’organisation : il reçoit `admin` / `editor` / `reader`.
