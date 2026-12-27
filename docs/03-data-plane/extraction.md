# Extraction

Catalogue : Postgres, MySQL, Stripe, HubSpot, CSV.

- Postgres : test, discover `information_schema`, extract lecture seule vers Parquet.
- MySQL : même contrat (`test`, `discover`, `extract`, `preview`). Stream `database.table`.
- Stripe : clé restreinte ; streams customer, subscription, subscription_item, price, coupon, invoice, invoice_line. Hors atelier, `api_base` est obligatoire. En atelier, le repli recette reste disponible.
- CSV : dépôt signé, un fichier = un stream.
- Documents : PDF, texte, tickets. Extract texte vers Bronze, puis index RAG. Jamais une métrique.
- HubSpot : jeton ; stream `companies` pour l’entrée `crm_company`. Hors atelier, `api_base` est obligatoire.

Porte : fichier lisible, schéma, chute de volume, colonnes sensibles hachées.
