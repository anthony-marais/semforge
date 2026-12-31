# ADR V2-21 — Ontologie proposée depuis les sources

**Accepté.** Le moteur propose l’ontologie depuis le catalogue Discover et, s’il est là, depuis Bronze. Il nomme types, propriétés, identifiants, liens, mappings, règles de contrat et questions exemples. Un humain retient. Rien n’est publié seul.

## Contrat proposé

Un domaine candidat porte :

- concepts avec propriétés typées
- identifiants candidats
- relations proposées depuis `*_id`, layouts, et clés du catalogue
- mappings stream/colonne → concept/propriété, avec provenance et confiance
- règles génériques : grain, identifiant, cardinalité
- questions exemples, jamais un montant

La première tranche reste déterministe et explicable. Un LLM de nommage, s’il arrive, reste un brouillon.

## Place

Cette décision remplace le plafond « ontologie avant les sources » de V2-10 pour le parcours produit. L’humain peut encore corriger le brouillon retenu. La signature publie.

## Hors décision

OWL/RDF comme Gold. Génération automatique d’Ossie depuis la seule ontologie. Activation automatique.
