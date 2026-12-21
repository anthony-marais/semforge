# Sécurité

- JWT Ed25519 seulement. `alg: none` et HS256 refusés.
- Secrets de source chiffrés AES-256-GCM dans le plane, jamais renvoyés.
- Colonnes sensibles hachées HMAC à l’atterrissage Bronze.
- Adresses sortantes : l’hôte d’une source ne peut pas viser le réseau interne du plane hors atelier (`SOURCE_HOST_FORBIDDEN`).
- Isolation Gold : `SET LOCAL ROLE g_<tenant>_live` (ou `_draft`), `search_path` vide.
- Événements : signature Ed25519 de `timestamp.corps`, horodatage < 5 min, dédoublonnage `event_id`.
- Usurpation : `act` présent → signature, effacement et identifiants BI refusés.
- Journaux structurés, jamais de secret.
