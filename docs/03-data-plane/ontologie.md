# Ontologie

La connaissance métier vivante est le modèle tenant retenu. Les fichiers `packs/{id}/{version}/ontology.yaml` et `packs/glossary.yaml` restent des exemples de forme. Dans l’atelier, l’ontologie se lit juste après la connexion et la découverte des sources. `GET /v1/ontology/knowledge` relit le glossaire, les exemples livrés et les modèles tenant, sans Bronze.

Le plane valide le schéma `contracts/schemas/ontology.schema.json` au chargement. Une ontologie invalide est refusée. Chaque domaine servi porte `version` et `ontology_hash`. Cette lecture ne publie rien.

Le plane compile le canonique tenant à la rétention et le valide contre l’ontologie, les modèles dbt et les datasets Ossie. Un concept inconnu, un modèle absent ou un montant est refusé. Chaque modèle servi porte `canonical_hash`. `published` reste `false`.

`GET /v1/ontology/blast-radius` compare deux versions d’un domaine et liste les objets touchés. Check reprend ce calcul entre le live et le brouillon. Aucun chiffre. Rien n’est publié.

Après discover, `POST /v1/ontology/runs` profile les streams du catalogue, lance Domain Discovery, rapproche les concepts de domaine, émet des claims typés, et exporte un brouillon Ossie. Bronze n’est pas requis pour proposer.

- Claims vérifiés contre Bronze s’il est déjà là. Sinon statut `draft`.
- Chaque claim porte provenance, confiance entière et présence Bronze.
- Les correspondances d’identité portent `same`, `narrower` ou `unresolved`. Une société CRM n’est pas le compte. `same` exige une décision déjà tenue dans le registre. Les streams restent distincts.
- Un extract `landed` dont les fichiers Bronze ont disparu reste `draft` : le proposeur ne plante pas. Recharger la source rétablit Bronze.
- Le mapping s’appuie sur l’ontologie de domaine. Il ne la remplace pas.
- Un humain retient un domaine candidat. Le plane compile le modèle tenant. Rien n’est publié.
- `domain_candidates` propose des domaines depuis le catalogue. Avant rétention, ils ne créent pas de Gold.
- Aucun chiffre dans la sortie.

NVIDIA Auto Ontology et OGDA restent des références. Semforge n’embarque pas ces moteurs.
