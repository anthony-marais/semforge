# Vidéos — ontologie, gouvernance, agents

Veille du 28 décembre 2026. Trois talks. Concepts à reprendre. Aucun runtime, aucun format OWL, aucune action d’écriture n’entre dans le produit.

| Talk                                              | Source                                                                                    | Durée |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----- |
| Ontology Governance \| Building a Robust Ontology | [Palantir, 23 juin 2026](https://www.youtube.com/watch?v=mzBDupsPPcs)                     | 30:39 |
| Why Agentic Systems Need Ontologies               | [Frank Coyle, AI Engineer, 23 juillet 2026](https://www.youtube.com/watch?v=Sir59K8ZDPU)  | 21:18 |
| Ontologies as Guardrails for Agents               | [Frank Coyle, AI Engineer, 29 novembre 2026](https://www.youtube.com/watch?v=438fSpJ-FjE) | 26:36 |

Les deux talks Coyle se recouvrent. Juillet pose le pourquoi et l’architecture minimale. Novembre ajoute hooks, SHACL, SPARQL, SWRL, provenance et OntoExplorer.

## Ce qu’ils disent

**Palantir.** L’ontologie modélise le métier tel qu’il fonctionne : noms, verbes, relations. Elle ne recopie pas un entrepôt ni les tables d’un système source. Quatre principes : domain-driven design, don’t repeat yourself, ouvert à l’extension et fermé à la modification, composition plutôt que hiérarchies profondes. Anti-patterns : god object, kitchen sink, silos départementaux ou systèmes, action sprawl, golden hammer, misnomer. Un nom vague trompe les humains et les agents.

**Coyle.** Un agent peut produire un appel d’outil syntaxiquement valide et violer les règles du domaine. Un paragraphe d’instructions en anglais ne ferme pas cet écart. L’IA neurosymbolique place le raisonnement probabiliste à l’intérieur et les contraintes logiques à l’extérieur. L’ontologie est une spécification formelle d’une conceptualisation partagée : entités, propriétés, relations, contraintes.

Ordre de construction retenu par Coyle : glossaire et taxonomie, ontologie, graphe de faits, puis garde-fous. Les termes se prennent chez les experts et dans le langage des clients. Schema.org, FOAF, SKOS, Dublin Core, PROV-O et DBpedia existent déjà.

RDFS infère. OWL contraint. Inférer et valider restent deux gestes distincts : une propriété fonctionnelle peut fusionner deux noms ; une cardinalité SHACL peut au contraire signaler trop de valeurs.

## Architecture agent, telle que Coyle la décrit

1. Lire la `stop_reason` : fin de réponse, limite de tokens, ou demande d’outil.
2. Avant l’outil : valider la forme des arguments. Pydantic à la porte.
3. Exécuter l’outil sans effet de bord durable.
4. Après l’outil : valider le résultat contre le domaine. Ontologie au grand livre.
5. Accepter, renvoyer au modèle, ou passer à un humain.

Les hooks Claude (`UserPromptSubmit`, `PreToolUse`, `PostToolUse`) sont des points d’interception. Ils ne remplacent pas le contrat.

Erreurs qu’une ontologie attrape, et qu’un prompt attrape mal : second remboursement sur la même commande, paiement envoyé au support plutôt qu’à l’acheteur, statut inventé du type `probably shipped`.

## Décision V2

Référence de conception d’ontologie et de gouvernance d’agent. Semforge garde déjà la chaîne **Domain → Ontology → Data Contracts → Data Engineering → Data Models → Semantic Layer**. Ces talks confirment les invariants. Ils ne les changent pas.

Le Gold reste un schéma étoile publié. Ossie signé reste le contrat. `query_metric` reste la seule porte d’un chiffre. OWL/RDF n’est pas le Gold. Voir [ontologie](../03-couches/ontologie.md), [lecture LLM](../03-couches/lecture-llm-rag.md) et [ADR V2-11](../02-architecture/decisions/adr-v2-11-ontologie-par-domaine.md).

## À reprendre

| Idée                                          | Traduction Semforge                                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Modéliser le métier, puis mapper les sources  | `ontology.yaml` précède le mapping. Le mapping ne redéfinit pas le concept.                                        |
| Un concept focalisé, sans colonnes techniques | `Account` porte identifiant, nom, plan. Pas `crm_batch_id`.                                                        |
| DRY dans un domaine                           | Un `account` dans `saas_revenue`. Pas un compte par source.                                                        |
| Correspondance sans fusion                    | Glossaire + `same` / `narrower` / `unresolved`. Un `Customer` Sales n’est pas le `Customer` Finance.               |
| Étendre sans casser le signé                  | Nouvelle version, `ontology_hash`, blast radius lu par Check avant signature.                                      |
| Nommer sans fixer le calcul                   | L’ontologie nomme `Revenue`. HT, TTC, remises et reconnaissance vivent dans les paramètres et Ossie.               |
| Noms et définitions pour les agents           | Chaque concept a une définition. Chaque relation a un `statement`. Les `metric_concepts` nomment MRR sans formule. |
| Probabiliste dedans, logique dehors           | Le LLM classe une intention. Le code lit `query_metric`. L’IA ne produit jamais un chiffre.                        |
| Valider avant et après                        | La demande se valide contre le catalogue Ossie signé. Le montant sort de `query_metric`.                           |
| Inférence ≠ validation                        | Les relations décrivent le domaine. `data_contract.expects` refuse une observation incomplète.                     |
| Provenance visible                            | Claims de mapping : `status`, `evidence`, `provenance`, `confidence`.                                              |
| Termes d’abord                                | Glossaire d’entreprise encore mince. Premier chantier utile avant d’ajouter des packs.                             |

## À laisser

- OWL/RDF comme Gold, ou comme runtime de `query_metric`.
- Ontologie globale unique à la Palantir, qui fusionnerait Sales, Finance et Ops.
- Actions d’écriture métier dans les systèmes sources. Semforge lit un chiffre signé.
- Génération automatique d’Ossie depuis la seule ontologie.
- Garde-fous uniquement dans le prompt.
- Graphe de connaissances ou SPARQL comme porte d’un montant.
- Text-to-SQL sur Bronze. Montant RAG.

On peut s’inspirer de RDFS/OWL pour nommer relations, cardinalités et classes disjointes. On ne remplace pas Postgres Gold, dbt, ni Ossie.

## Checklist pour une tranche

Quand une tranche touche l’ontologie, le mapping ou l’assistant :

1. Le concept décrit-il le métier, ou recopie-t-il une source ?
2. Le terme est-il défini dans le domaine, et éventuellement relié au glossaire ?
3. Une correspondance entre domaines est-elle déclarée, sans fusion silencieuse ?
4. Le changement a-t-il un blast radius lisible avant signature ?
5. L’assistant ne voit-il que le modèle signé ?
6. Le chiffre sort-il uniquement de `query_metric` ?
7. Une identité incertaine reste-t-elle `unresolved` ?

En une phrase : l’ontologie dit ce qui existe, le mapping dit d’où ça vient, Ossie dit comment on calcule, la signature dit ce qui est vrai, `query_metric` est la seule porte du chiffre.
