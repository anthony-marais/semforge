# Atelier dbt V2

L’atelier est le poste graphique de l’intégrateur sur le médaillon. Build montre l’arbre des modèles, le DAG live, l’inspecteur, la preview, les tests et l’historique. Le geste suit wickd ; le code reste Semforge. wickd n’est pas embarqué.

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

Binaire wickd. Terminal bash. Client Git dans l’atelier. `profiles.yml` libre. SQL libre du lecteur. Dashboards MetricFlow comme Gold. Assistant qui répond un montant depuis les lignes.

Le versioning Git des définitions est un chantier ultérieur, hors de cet atelier. Voir [versioning Git](versioning-git.md).
