# Parcours nominal

1. Créer l’organisation, ouvrir le workspace (`POST /v1/tenant`). Preuve : statut `active`.
2. Setup → Sources : brancher Postgres, Stripe, HubSpot ou un CSV. Preuve : test, secret absent du SaaS.
3. Setup → Pack : lire la fiche `saas_revenue`, sans montant. 1.1.0 s’ouvre en brouillon ; le live reste 1.0.0.
4. Setup → Bind : lier les streams et poser les paramètres.
5. Setup → Check : comparer brouillon et live, relire les identités, ouvrir Build.
6. Setup → Sign : signer (owner ou admin, 2FA).
7. Lire Revenue, expliquer et exporter dans Reports, demander à l’assistant.

Le `reader` voit Revenue, Reports, Assistant et la définition signée. Il ne voit ni Setup, ni Build, ni Activity.
