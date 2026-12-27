# Atelier dbt V2

L’atelier est le poste de l’intégrateur sur le médaillon. La v1 montre DAG, SQL, tests, Gold, santé. La V2 vise le geste d’un poste dbt vivant, sur le modèle de wickd, reconstruit dans Semforge.

## À livrer

| Capacité                                 | Borne                                   |
| ---------------------------------------- | --------------------------------------- |
| DAG live, statut de run, sélecteur       | Lecture integrator+                     |
| Run / build / test du brouillon          | Jamais de publication                   |
| Impact amont / aval avant signature      | Liste modèles, tests, métriques touchés |
| Dérive schéma, fraîcheur, tests en échec | Santé du lot                            |
| Preview bornée, lignes de test en échec  | Aucun montant live hors citation        |
| Historique de run par nœud               | Filtré par tenant                       |
| Lineage colonne, contrats                | Quand un pack dépasse un domaine        |
| Assistant d’atelier                      | Propose un diff ; un humain accepte     |

## Bornes déjà écrites

`owner`, `admin`, `integrator`. Pack publié verrouillé. Brouillon tenant en `SELECT` / `WITH`. Rien de publié sans signature. L’éditeur ne produit jamais un montant.

## Hors atelier

Binaire wickd. Terminal bash. Git client. `profiles.yml` libre. SQL libre du lecteur. Dashboards MetricFlow comme Gold. Assistant qui répond un montant depuis les lignes.
