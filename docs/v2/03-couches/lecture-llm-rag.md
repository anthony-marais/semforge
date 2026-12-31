# Lecture, LLM, RAG V2

## Trois portes, un Gold

Après signature, la lecture passe par le modèle publié :

- `lookup_entity` : une fiche, ses propriétés, ses liens
- `query_records` : filtre, dimension, top, période
- `query_metric` : un agrégat signé. Valeurs en chaînes décimales

Chaque lecture cite version et lignée. Explain et reconcile s’appuient sur ces portes. Le LLM, l’explorateur et le dashboard passent par les mêmes portes. Toute lecture publiée exige le domaine. Un oubli est refusé.

`query_metric` reste la seule lecture d’un montant. Voir [ADR V2-22](../02-architecture/decisions/adr-v2-22-lecture-modele-publie.md).

## LLM

Le modèle voit le catalogue publié. Il classe l’intention vers une des trois portes. Le code compose la réponse. Dossier de preuve. Mode règles en repli et en CI.

Le grounding OGDA se traduit ainsi : le LLM n’agit que sur les objets du modèle signé.

Coyle formule le même invariant autrement : raisonnement probabiliste à l’intérieur, contraintes logiques à l’extérieur. La demande se valide contre le catalogue signé. Un prompt ne remplace pas ce contrat. Voir [vidéos — ontologie, gouvernance, agents](../04-veille/videos-ontologie-agents.md).

Une question sans réponse dans le modèle est refusée, avec ce qui manque.

## RAG

Index des documents acceptés du tenant. Extraíts cités. Contradictions visibles. Faits documentaires inspirés d’open-ontologies : une phrase source, pas de fusion silencieuse.

SereneDB est le candidat d’exécution RAG. Postgres + recherche actuelle peut suffire tant qu’aucune source documentaire n’existe.

## Lignée de réponse

Une citation porte un pointeur : source, stream, clé ou ligne, modèle, colonne, version. Le lecteur ne voit que la lignée de sa réponse. Voir [ADR V2-23](../02-architecture/decisions/adr-v2-23-lignee-bout-en-bout.md).

## Hors lecture

SQL libre du lecteur. Text-to-SQL sur Bronze ou sources. Lecture live des sources. Montant RAG. Repli vers une métrique par défaut. Catalogue Cube à côté d’Ossie.
