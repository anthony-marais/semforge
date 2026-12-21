# Périmètre

Ce que la reconstruction livre, dans quel ordre, et ce qui reste dehors. La v1 vise la parité du wedge sur un seul chemin, plus Stripe comme source du MRR.

## Vue d'ensemble

| Domaine                 | v1 (R0–R8)                                                                | v1.1 (R9–R12)                                      | Plus tard                                      | Dehors                                                     |
| ----------------------- | ------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| Compte                  | Inscription, connexion, passkey, 2FA, organisation, invitations, 4 rôles  | —                                                  | SSO SAML                                       | —                                                          |
| Sources                 | Postgres, Stripe, CSV ; test, découverte, choix des streams, aperçu       | HubSpot                                            | Chargebee, Salesforce, dossier surveillé, Odoo | Connecteurs à la demande hors catalogue                    |
| Chargement              | Run `load`, Bronze Parquet, porte, colonnes sensibles hachées             | —                                                  | Incrémental fin par stream                     | CDC temps réel                                             |
| Domaines                | Pack `saas_revenue`, détection par signatures, activation, liaisons       | Rapprochement d'identité                           | Packs Sales, Finance ; packs brouillons        | Constructeur de modèles libre                              |
| Définition              | 6 choix signés, brouillon, signature, versions, retour arrière            | 2 choix de plus (date du churn, usage)             | Quatre-yeux configurable                       | —                                                          |
| Chiffres                | `mrr`, `arr`, `paying_accounts`                                           | Mouvements, churn logo, NRR, GRR, écart expliqué   | Croisements entre packs                        | LTV, CAC, prévisions, IFRS 15                              |
| Lecture                 | Rapport `signed_mrr`, filtres période et plan, citations                  | Rapport board mensuel                              | Exploration au clic, filtre croisé             | Éditeur de rapports libre, SQL ou DAX saisi par le lecteur |
| Assistant               | Questions de valeur, de variation, de définition ; refus ; modèle local   | Décomposition par mouvement                        | Mode fournisseur externe                       | Réponse chiffrée sans outil                                |
| Sorties                 | PDF du rapport, PBIP                                                      | Abonnement courriel après rafraîchissement, seuils | API de lecture pour l'éditeur                  | Écriture vers les sources                                  |
| Exploitation            | Planification, surveillance, notification d'échec, sauvegarde, effacement | —                                                  | Tableaux de bord d'exploitation                | —                                                          |
| Placement               | Atelier, hébergé UE                                                       | —                                                  | Site client (canal sortant), plusieurs planes  | —                                                          |
| Facturation de Semforge | Hors app (facture manuelle)                                               | —                                                  | Stripe Billing                                 | —                                                          |

## v1 en une démonstration

1. L'owner crée l'organisation ; le plane ouvre le tenant.
2. L'intégrateur branche la base applicative (Postgres) et Stripe, choisit les streams, lance un chargement.
3. Semforge propose « Revenus SaaS » ; l'intégrateur l'active et lie l'entrée `subscription_month`.
4. Le brouillon se construit ; les tests passent ; les chiffres du brouillon s'affichent avec les six choix.
5. Le CFO (rôle `admin`) relit les choix et signe. Le brouillon devient le Gold en ligne.
6. Un lecteur voit le MRR signé, l'exporte en PDF, demande « Quel est le MRR de mars ? » et lit la réponse citée `mrr@3`.
7. L'intégrateur télécharge le PBIP. Le rafraîchissement quotidien tourne ; un échec prévient par courriel.

Preuve : `make recette` rejoue ces étapes sur l'éditeur fictif ([recette](../07-qualite/recette-editeur-saas.md)).

## Dehors, et pourquoi

| Sujet                                            | Raison                                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------------------- |
| LTV, CAC, prévision de MRR                       | Une hypothèse ou une autre source, pas une définition signée                     |
| Reconnaissance du revenu (IFRS 15)               | Pack Finance, plus tard                                                          |
| Éditeur de rapports libre, SQL ou DAX du lecteur | Le lecteur lit des chiffres signés ; il ne fabrique pas de mesure                |
| Écriture vers les sources (reverse ETL)          | Semforge lit, il ne modifie pas les systèmes du client                           |
| Connecteur sur demande                           | Le prix du wedge suppose une mise en route industrialisée sur un catalogue fermé |
| Chat généraliste, crédits d'IA                   | L'assistant répond sur les métriques signées, rien d'autre                       |
