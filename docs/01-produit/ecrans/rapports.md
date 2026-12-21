# Écran — Rapports

Rapport `signed_mrr`, filtres période et plan. Sans query, la page ouvre le dernier mois de la série (`2026-10`). Les paramètres `from` / `to` restent prioritaires. Titres humains : MRR, ARR, Paying accounts. Download PDF est l’export principal.

Explain : phrase d’atelier (comptés / inactifs) puis le plan technique. Si Stripe MRR vaut 0 et qu’une connexion Stripe existe : « Load Stripe streams ». Sinon : connecter Stripe.

Les mouvements live n’apparaissent que si le pack signé les expose.

**Preuve** : `/dashboard/reports?from=2025-03&to=2025-03` montre 16 536,41 €.
