# Ontologie

Après discover et Bronze, `POST /v1/ontology/runs` profile les streams, émet des claims typés, et exporte un brouillon Ossie.

- Claims vérifiés contre Bronze. Sinon statut `draft`.
- Construction aveugle aux questions métier.
- Packs candidats seulement. Un humain active. Rien n’est publié.
- Aucun chiffre dans la sortie.

NVIDIA Auto Ontology et OGDA restent des références. Semforge n’embarque pas ces moteurs.
