# Usages V2

## Reporting

Dashboard, PDF, Power BI et tout outil BI lisent le Gold signé via l’Ossie tenant. Le rapport ne recalcule pas. Un montant passe par `MetricFigure` et citation. Un domaine sans métrique retenue n’affiche aucun montant.

## LLM

Après signature, l’assistant lit le modèle publié. Il classe l’intention vers `lookup_entity`, `query_records` ou `query_metric`. Le code lit le Gold. La réponse cite la version et la lignée. Mode règles en repli.

## Explorateur

Un lecteur ouvre une fiche, ses liens, un filtre ou une dimension sur le Gold signé. Preview Gold d’atelier reste un outil intégrateur.

## RAG

Quand une source est un texte, un ticket, un PDF ou une page, le RAG indexe les documents acceptés du tenant. Le LLM reçoit des extraits cités. Les contradictions entre documents restent visibles. Aucun montant ne sort de cette voie.

## Atelier

L’intégrateur inspecte et relance un brouillon. L’éditeur SQL du brouillon tenant reste `SELECT` / `WITH`. L’atelier ne publie pas. L’assistant d’atelier propose un diff YAML ou SQL ; un humain accepte.

## Versioning Git

Chantier ultérieur. L’owner relie le dépôt de l’organisation. L’intégrateur commit le brouillon et importe une branche. Check montre la dérive et l’état de la PR. La signature pousse le snapshot signé. Un merge Git ne publie pas. Voir [versioning Git](../03-couches/versioning-git.md).

## Hors usage

SQL libre du lecteur. Interrogation live des sources client. Chat générique hors pack. Montant inventé. Terminal et client Git dans l’atelier.
