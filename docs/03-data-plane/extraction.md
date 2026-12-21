# Extraction

Catalogue fermé : Postgres, Stripe, HubSpot, CSV.

- Postgres : test, discover `information_schema`, extract lecture seule vers Parquet.
- Stripe : clé restreinte ; streams customer, subscription, subscription_item, price, coupon, invoice, invoice_line. En atelier, un faux serveur sert les objets de la recette.
- CSV : dépôt signé, un fichier = un stream.
- HubSpot : jeton ; stream `companies` pour l’entrée `crm_company`.

Porte : fichier lisible, schéma, chute de volume, colonnes sensibles hachées.
