# Écrans

Un fichier par écran : rôle, contenu, actions, états, critères d'acceptation. Les libellés d'interface restent en anglais comme aujourd'hui ; tous passent par un fichier de messages pour ajouter le français sans toucher aux composants.

## Navigation

| Menu      | Écran                                   | Visible pour              | Remplace dans l'app actuelle                                                       |
| --------- | --------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------- |
| Home      | [Accueil](accueil.md)                   | tous                      | Home                                                                               |
| Reports   | [Rapports](rapports.md)                 | tous                      | Lecteur, push de rapport                                                           |
| Assistant | [Assistant](assistant.md)               | tous                      | Chatbot                                                                            |
| Sources   | [Sources](sources.md)                   | owner, admin, integrator  | Sources, Ingestion, Connectors, Destinations                                       |
| Domains   | [Domaines](domaines.md)                 | owner, admin, integrator  | Domains, feuille de domaine, feuille de mapping, Tables (Layers, Catalog, Lineage) |
| Monitor   | [Surveillance](surveillance.md)         | owner, admin, integrator  | Monitor, Health, Alerts                                                            |
| Settings  | [Réglages](reglages.md)                 | tous (contenu selon rôle) | Settings                                                                           |
| Admin     | [Admin plateforme](admin-plateforme.md) | admin plateforme          | Admin (users, organizations, notifications, app-config)                            |

Les écrans Leads, Chatbot à crédits, Choose plan et Billing disparaissent ([simplifications du control plane](../../04-control-plane/simplifications.md)).

## Trois verbes

Les menus suivent les trois gestes du produit : **Connect** (Sources), **Prepare** (Domains : lier, construire), **Sign** (Domains : signer).

« Approve » devient « Sign » : le mot vendu est « signé », l'écran le dit.

## Principes d'interface

1. **Tout chiffre porte sa citation** : `mrr@3 · lot du 26/11 06:02 · qualité ok`. Un composant unique (`MetricFigure`) l'affiche ; aucun écran ne formate un chiffre à la main.
2. **Un brouillon se voit** : bandeau « Draft — not signed », couleur distincte, jamais visible d'un `reader`.
3. **Un état vide mène à l'action suivante** : pas de page blanche, un bouton qui fait avancer le parcours.
4. **Une erreur montre son code et une action** : le message vient du catalogue d'erreurs du plane ([codes d'erreur](../../03-data-plane/runs/erreurs.md)).
5. **Le plane indisponible ne casse pas l'app** : les écrans de compte et de réglages restent utilisables ; les écrans de données affichent « Data plane unreachable » avec l'heure du dernier contact.
6. **Pas de sondage agressif** : les écrans qui suivent un run interrogent toutes les 3 secondes tant que le run est actif, puis s'arrêtent.
