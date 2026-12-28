# Identité

Registre entre compte applicatif, client Stripe et société HubSpot.

- `same` : même entité
- `narrower` : l’un est un sous-ensemble de l’autre
- `unresolved` : pas de décision ; jamais de fusion silencieuse

Les paires vivent dans le plane. Leur empreinte entre dans la définition signée. L’écran de signature liste les non résolues. HubSpot est dans le catalogue et rejoint le registre d’identité.

Le Mapping Engine lit ce registre. Il émet des claims `correspondence` avec la même discipline. Il n’écrit pas dans le registre. Une société CRM validée contre un compte reste `narrower` au mapping : les streams ne fusionnent pas.
