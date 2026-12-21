# Connexions et chargement

Brancher une source, découvrir ce qu'elle contient, en copier les streams choisis dans le Bronze. Capacités `connections` et `extract`.

## Connexion

| Action              | Route                                      | Ce qui se passe                                                                                                                                         |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Créer               | `POST /v1/connections`                     | La configuration est validée contre le schéma du connecteur ; le secret est chiffré ([socle](../socle/README.md#secrets)) ; rien n'est lu sur la source |
| Tester              | `POST /v1/connections/{id}/test`           | Le connecteur ouvre une session et fait la lecture la plus petite possible ; résultat écrit dans `last_test_*`                                          |
| Découvrir           | `POST /v1/connections/{id}/discover`       | Liste les streams et leurs colonnes ; met à jour `plane.streams` sans toucher à la sélection existante                                                  |
| Choisir             | `PATCH /v1/connections/{id}`               | Coche les streams, fixe le mode (`full`, `append`) et la colonne curseur                                                                                |
| Remplacer le secret | `PATCH /v1/connections/{id}` avec `secret` | Le nouveau secret est testé avant de remplacer l'ancien                                                                                                 |
| Supprimer           | `DELETE /v1/connections/{id}`              | Refusé si une définition (brouillon ou signée) la lie ; sinon supprime la connexion et ses streams ; le Bronze reste jusqu'à la purge                   |

Après la découverte, les streams qu'un pack sait utiliser sont cochés par défaut ; les autres ne le sont pas. La liste d'exclusion du registre (`*_backup_*`, `tmp_*`, `stg_*`, `_prisma_migrations`) n'est jamais cochée.

## Chargement (run `load`)

| Étape     | Fait                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `connect` | Relit la connexion, déchiffre le secret en mémoire, ouvre la session                                                                                   |
| `extract` | dlt lit chaque stream choisi et écrit du Parquet dans le dossier temporaire du run (backend Arrow, morceaux de 50 000 lignes)                          |
| `land`    | Ajoute `_extract_id` et `_extracted_at`, hache les colonnes sensibles, envoie les fichiers dans le lac, écrit le manifeste                             |
| `gate`    | Applique la [porte](../stockage/lac.md#porte) ; écrit la ligne `plane.extracts` en `landed` ou `rejected` ; met à jour `cursor_value` en mode `append` |

Un stream en échec n'arrête pas les autres : le run finit `failed` si au moins un stream a échoué, avec le code du premier échec et le détail par stream.

## dlt, comment on s'en sert

- Un pipeline dlt par run, dans le dossier temporaire ; son état n'est pas gardé entre deux runs.
- Le curseur du mode `append` vit dans `plane.streams.cursor_value` ; le run le passe à dlt en valeur initiale.
- Sources dlt utilisées : `sql_database` (Postgres), `rest_api` (Stripe, HubSpot). Le CSV passe par DuckDB (`read_csv`).
- Aucune normalisation de noms par dlt : les noms de colonnes de la source sont gardés ; dlt n'ajoute pas ses colonnes `_dlt_*` au Parquet final.

## Modes

| Mode            | Lecture                                               | Quand                                                                 |
| --------------- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| `full` (défaut) | Tout le stream à chaque chargement                    | Objets qui changent (abonnements, clients, prix) ; volumes du wedge   |
| `append`        | Lignes dont le curseur dépasse la dernière valeur vue | Tables en ajout seul et volumineuses (événements, factures anciennes) |

Le Silver d'un build garde, par clé du stream, la ligne de l'extraction la plus récente : les deux modes donnent le même Silver.

## Colonnes sensibles

Trois sources, cumulées dans `plane.streams.sensitive_columns` :

1. le connecteur, pour ses streams connus (Stripe : e-mail, téléphone, adresses du client) ;
2. des motifs de nom, pour les bases et les CSV : `email`, `mail`, `phone`, `tel`, `address`, `street`, `first_name`, `last_name`, `birth`, `iban`, `ssn` ;
3. l'utilisateur, qui peut en ajouter au choix des streams ; il ne peut pas retirer une colonne désignée par le connecteur.

À l'atterrissage elles deviennent `h:<hmac>` : on peut toujours joindre ou compter, on ne peut plus lire. Les streams de contacts ne sont pas extraits du tout en v1.

## Dépôt CSV

1. `POST /v1/uploads` rend une URL de dépôt signée, limitée à une clé, 200 Mo et 15 minutes.
2. Le navigateur dépose le fichier directement dans le lac.
3. Le control plane lance un `load` sur la connexion CSV du tenant avec `upload_id` : DuckDB détecte encodage (UTF-8, sinon Windows-1252), séparateur et types, puis écrit le Parquet. Le stream prend le nom du fichier sans extension.

En site client, le dépôt passera par un dossier surveillé sur le réseau du client (plus tard).

## Performances visées

| Cas                                                                                      | Cible   |
| ---------------------------------------------------------------------------------------- | ------- |
| Recette, base applicative entière (≈ 30 tables, quelques dizaines de milliers de lignes) | < 60 s  |
| Stripe de la recette (220 clients, 24 mois de factures)                                  | < 120 s |
| Test de connexion                                                                        | < 10 s  |

## Pages

- [Connecteurs](connecteurs.md) : configuration, streams, modes, erreurs de chacun.
- [Lac](../stockage/lac.md) : clés, manifeste, porte, rétention.
