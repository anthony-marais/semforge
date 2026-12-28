# ADR V2-16 — Correspondances d’identité sur le mapping

**Accepté.** Le Mapping Engine porte `same` / `narrower` / `unresolved`. Il ne fusionne pas d’identifiants. Un mapping n’active rien. Rien n’est publié.

## Claim

Un claim `correspondence` relie deux streams. Le payload nomme les streams, les concepts et la relation. La provenance et la confiance entière restent celles du rang 21.

Les règles sont déterministes, sans LLM :

- `crm_company` contre `account` → `narrower`. Une société CRM n’est pas le compte payeur.
- deux streams du même concept métier → `unresolved` par défaut.
- `same` seulement si le registre d’identité a déjà une décision humaine (`identity_pairs.relation = same`, ou `match_pairs.status = accepted`) **et** les deux concepts sont le même concept métier.

Une validation HubSpot ne fusionne pas les streams. `hubspot.companies` reste distinct de `public.accounts`. Un `layout_group` ne produit pas `same`. Le brouillon Ossie garde un dataset par stream.

## Lecture

`POST /v1/ontology/runs` lit le registre en lecture seule. Il n’écrit pas dans `identity_pairs` ni `match_pairs`. Les runs déjà stockés sans correspondance sont complétés à la lecture : `narrower` ou `unresolved`, jamais `same` inventé. Setup · Ontology · Mapping affiche la relation. La décision d’identité reste sur Domaines.

## Hors décision

Nouvelle UI de validation d’un claim. Activation automatique. Fusion d’identifiants dans Ossie ou `dim_account`. Modèle canonique nommé. Glossaire. Semantic Generation. Un chiffre dans la sortie.
