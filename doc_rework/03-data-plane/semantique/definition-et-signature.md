# Définition et signature

La définition rassemble tout ce qui change un chiffre. La signer, c'est dire « ce chiffre-là est le nôtre », et le publier.

## Contenu

| Champ          | Contenu                                                                                                                | Qui le change     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `pack_version` | Version du pack lue par le build                                                                                       | integrator, admin |
| `bindings`     | Pour chaque entrée : méthode, connexion, stream, colonnes, constantes ([liaisons](../packs/activation-et-liaisons.md)) | integrator, admin |
| `parameters`   | Les choix signables du pack ([choix du pack Revenus SaaS](../../05-packs/revenus-saas/choix-signes.md))                | integrator, admin |
| `metrics_meta` | Par métrique : libellé, description, synonymes, propriétaire                                                           | integrator, admin |

Exemple de `parameters` pour la recette :

```json
{
	"annual_normalization": "divide_by_12",
	"discount": "deduct_while_active",
	"trial": "exclude_until_paid",
	"paused": "exclude",
	"unpaid": "include_until_cancel",
	"currency_conversion": { "method": "fixed_rates", "rates": { "USD": "0.92" } }
}
```

## Empreinte

`content_hash = "sha256:" + hex(sha256(json_canonique))` où le JSON canonique contient les quatre champs ci-dessus :

- clés triées, aucun espace, UTF-8 ;
- nombres décimaux écrits en chaînes (`"0.92"`), jamais en flottants ;
- identifiants en minuscules.

L'empreinte relie trois choses : la définition affichée à l'écran, le lot brouillon construit, la signature. Si l'une diffère, on ne signe pas.

## Cycle de vie

```mermaid
stateDiagram-v2
  [*] --> draft: activation ou première modification après signature
  draft --> draft: PUT …/definition
  draft --> signed: POST …/definition/sign
  signed --> superseded: une version plus récente est signée
  signed --> signed: retour arrière (redevient la version en ligne)
```

- Une seule version `draft` à la fois par domaine.
- Les versions sont des entiers croissants par domaine : la v1 est créée à l'activation.
- Une version signée ne change plus. Modifier après signature crée la version suivante en brouillon, copiée de la signée.
- `PUT …/definition` remplace les champs envoyés et garde les autres ; chaque appel recalcule l'empreinte et la validation, et rend obsolète le lot brouillon précédent.

## Signer

Conditions, vérifiées par le plane :

| Condition                                           | Code si non tenue                           |
| --------------------------------------------------- | ------------------------------------------- |
| Jeton d'un `owner` ou d'un `admin`, sans usurpation | `AUTH_FORBIDDEN`, `IMPERSONATION_FORBIDDEN` |
| `content_hash` envoyé = empreinte du brouillon      | `DEFINITION_HASH_MISMATCH`                  |
| Un lot brouillon existe avec cette empreinte        | `DRAFT_NOT_BUILT`                           |
| Aucun test bloquant en échec dans ce lot            | `DRAFT_TESTS_FAILED`                        |

Effet, dans une transaction : la définition passe `signed`, l'ancienne `superseded`, le brouillon devient le Gold en ligne, `activations.signed_version` avance, l'événement `definition.signed` part ([publication](../construction/publication-gold.md#signer-cest-promouvoir-le-brouillon)).

Le control plane écrit de son côté une ligne d'audit avec l'utilisateur, la version et l'empreinte.

## Ce que l'écran compare avant de signer

Sans route dédiée, le control plane assemble :

- les paramètres et liaisons changés : différence entre `signed` et `draft` de `GET …/definition` ;
- l'écart des chiffres : `query_metric` sur la cible `draft` avec `compare_target: live`, qui rend les deux valeurs et l'écart ;
- les tests : ceux du lot brouillon, avec les avertissements.

## Ce qui disparaît

- La signature de métriques une à une (`POST /v1/semantics/sign` avec une liste) : on signe la définition entière du domaine.
- Les métriques brouillons écrites par le client (`POST /v1/semantics/draft/metrics`) : les expressions viennent du pack.
- Les contrats ODCS à côté des définitions : les tests dbt du pack les remplacent.

## Plus tard

- Quatre yeux : la personne qui signe ne peut pas être celle qui a modifié le brouillon, réglable par organisation.
- Signature avec preuve (horodatage externe) si un client la demande pour un audit.
