# Sécurité

Ce qu'on protège, contre quoi, et la couche qui s'en charge. Les mesures de l'existant passent toutes, sauf le chiffrement Parquet par tenant, reporté avec une raison écrite.

## Ce qu'on protège

| Bien                                       | Menace principale                                              |
| ------------------------------------------ | -------------------------------------------------------------- |
| Données des clients (Bronze, Silver, Gold) | Lecture par un autre tenant, fuite hors UE                     |
| Secrets de source                          | Fuite dans les journaux, la file, la base du SaaS              |
| Intégrité d'un chiffre signé               | Modification silencieuse d'une définition ou d'un lot en ligne |
| Comptes                                    | Prise de compte d'un signataire                                |

## Isolation d'un tenant, couche par couche

| Couche               | Mesure                                                                                                                                                                                                                                                                                                                                                | Preuve                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Jeton                | Le tenant vient de la revendication `tenant` ; aucun paramètre de requête ne le remplace                                                                                                                                                                                                                                                              | Suite d'attaque : tenant dans le corps ou le chemin ignoré                                  |
| Lac                  | Toute clé S3 se construit par une seule fonction qui préfixe le tenant et refuse `..`, `/` en tête, caractères hors liste                                                                                                                                                                                                                             | Test de traversée                                                                           |
| Base plane           | Toutes les requêtes de métadonnées filtrent par `tenant_id` dans la couche `store` ; aucune requête sans                                                                                                                                                                                                                                              | Test d'inventaire des requêtes                                                              |
| Gold                 | Lecture par `SET LOCAL ROLE g_<tenant>_live` (ou `g_<tenant>_draft`) dans une transaction en lecture seule ; ces rôles n'ont de droit que sur les schémas de leur tenant                                                                                                                                                                              | Test : lire le schéma d'un autre tenant échoue                                              |
| Requête de métrique  | Le moteur compile depuis la définition ; les filtres sont validés contre les dimensions déclarées, les valeurs sont liées                                                                                                                                                                                                                             | Test d'injection                                                                            |
| Build                | Un fichier DuckDB par run, dans un dossier temporaire supprimé à la fin ; le projet dbt est copié par run                                                                                                                                                                                                                                             | Test : deux builds parallèles de deux tenants ne partagent aucun fichier                    |
| Connexions sortantes | En `heberge`, une source ne peut viser ni une adresse de boucle locale, de lien local (`169.254.0.0/16`) ou privée, ni un service du plane ; l'adresse est vérifiée après résolution DNS, à chaque connexion (`SOURCE_HOST_FORBIDDEN`). En `site-client` et en `atelier`, les adresses privées sont permises, les services du plane restent interdits | Suite d'attaque : `127.0.0.1`, `169.254.169.254`, un nom qui résout vers une adresse privée |

## Secrets

- Les secrets de source sont stockés **seulement dans le plane**, chiffrés en AES-256-GCM avec `PLANE_SECRET_KEY` (version de clé stockée avec le chiffré, pour la rotation).
- Ils ne passent jamais dans `plane.runs.payload` : le worker relit la connexion au moment d'extraire.
- Les journaux passent par un filtre qui masque les champs déclarés secrets par le connecteur et les motifs connus (`sk_live_`, `postgres://…:…@`).
- Liste des clés et rotation : [secrets et clés](../08-exploitation/secrets-et-cles.md).

## Données personnelles

- Les colonnes sensibles d'un stream (e-mail, téléphone, adresse, nom d'une personne) sont désignées par le connecteur pour ses streams connus, par des motifs de nom pour les bases et les CSV, et l'utilisateur peut en ajouter au choix des streams. Il ne peut pas en retirer une que le connecteur désigne.
- À l'atterrissage, elles sont remplacées par un HMAC-SHA256 avec une clé dérivée du tenant : les jointures restent possibles, la valeur n'est plus lisible.
- Les streams qui ne servent aucun pack ne sont pas cochés par défaut. Les contacts HubSpot ne sont pas extraits (v1.1).
- Effacement d'un tenant : suppression du préfixe, des schémas et des métadonnées ([sauvegarde et effacement](../08-exploitation/sauvegarde-et-effacement.md)).

## Chiffrement

| Où              | v1                                                                            |
| --------------- | ----------------------------------------------------------------------------- |
| En transit      | TLS entre navigateur et app, app et plane, plane et sources, Power BI et Gold |
| Au repos, lac   | Chiffrement du volume ou chiffrement côté serveur du stockage objet           |
| Au repos, bases | Chiffrement du volume                                                         |
| Secrets         | AES-256-GCM applicatif, en plus                                               |

Reporté : le chiffrement Parquet par tenant (clé dérivée par HKDF, rechiffrement `plane-storage-rewrap`). Il coûte un contournement de lecture DuckDB fichier par fichier et un outillage de rotation. Il revient si l'offre mutualisée promet l'effacement par destruction de clé ([registre](../03-data-plane/simplifications.md)).

## Comptes

- Better Auth : mot de passe, passkeys ; 2FA obligatoire pour `owner` et `admin` ([comptes et organisations](../04-control-plane/modules/auth-et-organisations.md#authentification-better-auth)).
- Sessions révocables depuis les réglages.
- Usurpation tracée, interdite pour signer ([rôles](../01-produit/roles-et-droits.md#admin-plateforme)).

## Intégrité de la signature

- Une définition signée ne se modifie pas : une nouvelle version la remplace.
- L'empreinte (`content_hash`) couvre la version du pack, les liaisons, les paramètres et les métadonnées des métriques.
- La signature vérifie que le lot brouillon a été construit avec cette empreinte et que ses tests bloquants passent.
- Le Gold en ligne n'est écrit que par une bascule qui enregistre le lot dans `plane.gold_batches`.

## Chaîne d'approvisionnement

- Garde de licences en CI : toute dépendance hors Apache 2.0, MIT, BSD, ISC, PostgreSQL bloque.
- Versions épinglées ; mises à jour hebdomadaires groupées.
- Images construites en CI, avec SBOM.

## Ce qui prouve

La suite d'attaque ([suite d'attaque](../07-qualite/suite-d-attaque.md)) tourne à chaque fusion vers `develop`.
