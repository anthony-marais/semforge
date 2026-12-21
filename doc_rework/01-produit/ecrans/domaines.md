# Domaines (Domains)

Activer un pack, lier ses entrées, construire le brouillon, relire les choix, signer. C'est l'écran où le chiffre naît.

## Pour qui

owner, admin, integrator. Seuls owner et admin voient le bouton **Sign** et **Roll back**.

## Liste

- **Proposed** : les packs que la détection propose, avec, pour chaque entrée, le stream retenu, le score et les colonnes manquantes. Bouton **Activate**.
- **Active** : les domaines activés, avec leur état.

| État affiché   | Condition                                                               |
| -------------- | ----------------------------------------------------------------------- |
| Needs bindings | Une entrée requise n'est pas liée                                       |
| Ready to build | Tout est lié, aucun lot brouillon                                       |
| Building       | Un build en cours                                                       |
| Draft ready    | Lot brouillon vert, définition non signée ou plus récente que la signée |
| Draft failed   | Dernier build brouillon en échec                                        |
| Signed         | Lot en ligne construit avec la version signée                           |
| Refresh failed | Dernier build en ligne en échec ; le lot précédent reste en ligne       |

## Détail d'un domaine

| Onglet     | Contenu                                                                                                                                                                                                                                                  |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bindings   | Une carte par entrée du pack : connexion, stream, correspondance colonne par colonne (proposée par la détection, modifiable), constantes (ex. mois facturés par an pour un abonnement annuel). Validation immédiate : colonne absente, type incompatible |
| Definition | Les paramètres signables, chacun avec sa question, son défaut, ses options et l'effet attendu. Les métadonnées des métriques : libellé, description, synonymes                                                                                           |
| Draft      | Les chiffres du brouillon par mois (MRR, ARR, clients payants), les résultats des tests, le nombre de lignes rejetées par raison. Bouton **Build draft**                                                                                                 |
| Sign       | Comparaison brouillon / signé : paramètres changés, écart par mois. Empreinte de la définition. Bouton **Sign** avec confirmation (« I sign definition v4 of Revenus SaaS »)                                                                             |
| History    | Versions signées : qui, quand, empreinte, paramètres. Bouton **Roll back** vers le lot précédent                                                                                                                                                         |
| Lineage    | Le graphe streams → entrées → modèles → tables Gold → métriques, avec l'extraction lue par chaque lot                                                                                                                                                    |
| Schedule   | Manuel, quotidien à une heure, ou horaire. Fuseau de l'organisation                                                                                                                                                                                      |
| Power BI   | Téléchargement du PBIP du domaine                                                                                                                                                                                                                        |

## Règles

- Liaisons, paramètres et métadonnées forment **la définition** : tout ce qui change un chiffre est signé ensemble. Modifier une liaison met à jour le brouillon ; le Gold en ligne garde les liaisons signées jusqu'à la prochaine signature.
- **Sign** est désactivé tant que le lot brouillon ne correspond pas exactement à la définition affichée (même empreinte) ou qu'un test bloquant échoue.
- Modifier un paramètre invalide le lot brouillon : il faut reconstruire avant de signer.
- Un choix dont l'entrée liée n'a pas les colonnes nécessaires est grisé, avec la colonne qui manque.
- **Roll back** remet en ligne le lot précédent **et** la version de définition avec laquelle il a été construit.

## Critères d'acceptation

- Sur la recette : activation, liaison proposée sans retouche, build brouillon vert, chiffres égaux à l'oracle, signature, en moins de 15 minutes d'intégrateur.
- Passer `trial` de `exclude_until_paid` à `include_at_planned_price`, reconstruire : le MRR de chaque mois concerné augmente et l'écart s'affiche dans l'onglet Sign.
- Un `integrator` qui appelle la signature reçoit `403`.
