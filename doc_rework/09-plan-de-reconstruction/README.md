# 09 — Plan de reconstruction

Comment passer de ce dossier à la nouvelle app : dans un dépôt neuf, en treize tranches verticales (R0 à R12), chacune fermée par une preuve rejouable. La v1 sort après R8 (`v1.0.0`), la v1.1 après R12 (`v1.1.0`).

## Pages

| Page                                | Contenu                                                                                                |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [Tranches](tranches.md)             | R0 à R12 : ce que chacune livre, sa preuve, les tests portés, ce qu'elle tranche                       |
| [Correspondance](correspondance.md) | Ancien → nouveau : paquets du plane, modules et écrans de l'app, modèles, routes, tests, documentation |
| [À reprendre](a-reprendre.md)       | Les fichiers de l'ancien dépôt qu'on porte, ce qu'on en garde, où ils vont                             |

## Principes

1. **Les juges d'abord.** R0 installe la recette et son oracle, la suite d'attaque, la suite de contrat et une CI qui bloque, avant la première fonctionnalité ([qualité](../07-qualite/README.md)).
2. **Une tranche traverse les deux plans.** Elle livre un geste complet, de l'écran au Gold, et finit par une preuve : une étape de `make recette`, un test nommé, un parcours Playwright. Pas de tranche « toute la base » ni « tous les écrans ».
3. **Porter, pas copier.** Un fichier de l'ancien dépôt n'entre que s'il figure dans [à reprendre](a-reprendre.md) ; il est réécrit à la structure cible, avec ses cas de test. Tout le reste s'écrit depuis ce dossier.
4. **Le pack s'écrit à la main.** Le SQL du MRR précède tout outil générique ; le seul générateur de la v1 transforme une liaison en modèle de staging ([règles de simplicité](../00-cadrage/regles-de-reconstruction.md#règles-de-simplicité)).
5. **Un point « À trancher » se tranche dans sa tranche.** La décision s'écrit dans la page qui la porte, ou dans un ADR si elle est structurante. Sans elle, la tranche n'est pas finie.
6. **Une tranche à la fois.** Seule R4 (Stripe) peut avancer en même temps que R5 : elle ne touche ni la signature ni la publication.

## Carte

| Tranche                                                   | Livre                                             | Preuve principale                                                      | Taille |
| --------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- | ------ |
| [R0](tranches.md#r0--fondations-et-juges)                 | Dépôt, atelier, CI bloquante, les trois juges     | `make up` sur un clone neuf ; le générateur redonne l'oracle à l'octet | M      |
| [R1](tranches.md#r1--comptes-organisations-tenant)        | Comptes, organisations, tenant, jeton, droits     | Parcours inscription → tenant actif ; vecteurs du jeton                | M      |
| [R2](tranches.md#r2--connexions-runs-et-bronze)           | Connexions, runs, Bronze                          | Recette, étapes 1 à 4                                                  | L      |
| [R3](tranches.md#r3--pack-saas_revenue-et-brouillon)      | Pack `saas_revenue` (méthode `table`), brouillon  | Brouillon égal à l'oracle sur 24 mois ; étapes 5, 6, 11                | L      |
| [R4](tranches.md#r4--stripe)                              | Stripe                                            | Méthode `stripe` égale à `expected_mrr_stripe.json`                    | M      |
| [R5](tranches.md#r5--signature-publication-planification) | Signature, publication, versions, planification   | Étapes 7, 8, 12 ; retour arrière sans reconstruction                   | L      |
| [R6](tranches.md#r6--lecture)                             | Accueil, rapports, citations, lignage             | Parcours du lecteur dans le navigateur                                 | M      |
| [R7](tranches.md#r7--assistant-power-bi-purge)            | Assistant, Power BI, purge du lac                 | Étapes 9 et 10 ; évaluation en mode règles                             | M      |
| [R8](tranches.md#r8--exploitation-et-mise-en-ligne)       | Exploitation, effacement, admin, mise en ligne    | Installation hébergée, restauration, effacement → `v1.0.0`             | L      |
| [R9](tranches.md#r9--hubspot-et-rapprochement)            | HubSpot, rapprochement d'identité                 | Écarts d'identité de la recette retrouvés                              | M      |
| [R10](tranches.md#r10--mouvements-et-rétention)           | Mouvements, rétention, rapport board              | `expected_movements.json`                                              | M      |
| [R11](tranches.md#r11--abonnements-pdf-et-seuils)         | Abonnements par courriel, PDF serveur, seuils     | Le PDF montre les valeurs de la page ; un seuil notifie une fois       | S      |
| [R12](tranches.md#r12--derniers-choix-et-écart-expliqué)  | Derniers choix signés, écart expliqué avec Stripe | L'écart expliqué égale la différence, chaque mois → `v1.1.0`           | S      |

Les tailles se comparent entre elles (S < M < L) ; ce ne sont pas des durées. L'ancien dépôt reste la démo jusqu'à R6.

## Une tranche est finie quand

- sa preuve passe en CI, et `make recette` passe sur une base vide jusqu'à la dernière étape livrée ;
- les tests qu'elle porte passent, réécrits contre la nouvelle API ([liste](correspondance.md#tests)) ;
- les contrats sont régénérés et la suite de contrat passe contre le faux plane et le vrai ;
- la suite d'attaque passe, si le plane a changé ;
- chaque nouveau code d'erreur a son message en anglais et en français ;
- ses points « À trancher » sont tranchés et écrits ;
- les pages de ce dossier qu'elle touche décrivent ce qui a été construit : un écart se corrige dans la même PR ;
- sa démonstration se rejoue sur l'atelier en moins de dix minutes.

## Branches et versions

- Le nouveau dépôt garde le Git Flow actuel ([façon de travailler](../00-cadrage/regles-de-reconstruction.md#façon-de-travailler)) : une branche `impl/r<N>-<slug>` par tranche ou par morceau de tranche, depuis `develop`, fusionnée par commit de merge.
- Rien n'est déployé hors atelier avant R8.
- Après R8 : branche `release/v1.0.0`, candidate `v1.0.0-rc.N` installée sur les machines de production avant tout client, puis tag `v1.0.0` sur `main` ([versions et images](../08-exploitation/installation.md#versions-et-images)).
- Après R12 : `v1.1.0` par le même chemin. Entre les deux, un correctif urgent passe par `hotfix/*`.

## L'ancien dépôt pendant la reconstruction

- Il reste la démo jusqu'à R6 : seuls y entrent les correctifs qui sauvent une démonstration (`fix/…`), aucune fonctionnalité.
- À R6, la nouvelle app fait la démo. L'ancien dépôt reçoit un dernier tag sur `main` et passe en lecture seule ; le site marketing y reste, gelé ([ADR 09](../02-architecture/decisions/adr-09-app-sans-site-marketing.md)).
- Aucune donnée n'est migrée, sauf les comptes des partenaires de conception, en R8 ([reprise des comptes](../04-control-plane/modele-de-donnees.md#migration-des-données-actuelles)). Les données du plane se rechargent depuis les sources.

## Documentation

- Ce dossier devient `docs/` du nouveau dépôt en R0 ([dépôt](../02-architecture/depot-et-arborescence.md)). Les chemins `docs/…` qu'il cite désignent l'ancien dépôt.
- `docs/09-standards-dev/collaboration.md`, `.cursor/rules/branches.mdc` et `CLAUDE.md` sont copiés en R0 : les agents travaillent dans le nouveau dépôt avec les mêmes règles.
- Le sort de chaque dossier de l'ancienne documentation : [correspondance](correspondance.md#documentation).
