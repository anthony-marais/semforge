# ADR 04 — Gold reconstruit, signer publie

**Accepté.** Chaque build reconstruit le Gold en entier dans `__next`, puis bascule. Signer promeut `__draft` vers le schéma en ligne, sans recalcul.
