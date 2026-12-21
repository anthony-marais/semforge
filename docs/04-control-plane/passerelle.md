# Passerelle

`lib/plane/` : interface unique, adaptateur HTTP, signature JWT EdDSA, faux plane, codes d’erreur.

`planeFor(organization, caller)` lie tenant, rôle plane et trace. Le navigateur ne voit jamais le JWT.

`PLANE_MODE=fake` pour les tests d’interface. Refusé en production.

Événements : `POST /api/plane/events`, signature, dédoublonnage.
