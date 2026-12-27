# open-ontologies

Source : [github.com/fabio-rovai/open-ontologies](https://github.com/fabio-rovai/open-ontologies). MIT. ~3 599 étoiles. Rust, MCP, OWL/RDF, SHACL, Lean 4.

## Ce qu’il fait

Lit des documents. Garde un fait seulement si sa phrase est dans la source. Conserve les contradictions. Raisonne OWL/RDFS avec certificat vérifié hors moteur. Cycle Terraform : plan, blast radius, score de risque, IRI verrouillés, apply, monitor, drift, rollback. Conservativité : un ajout peut retyper sans rien retirer.

## Décision V2

Référence RAG documentaire et cycle de vie du modèle. Stack RDF distincte du Gold relationnel. Lean 4 trop lourd pour la première V2.

## À reprendre

Citations obligatoires. Contradictions visibles. Blast radius avant signature. Un changement de pack liste les métriques touchées. Vérificateur indépendant ≈ empreinte + oracle.

## À laisser

OWL comme modèle Gold. Apply non bloqué par le risque, tel quel. Produit hébergé Tesseract comme dépendance.
