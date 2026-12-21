# Admin plateforme

L'espace de l'opérateur Semforge. Il n'est pas visible des clients.

## Pour qui

Les utilisateurs avec `user.role = admin`.

## Onglets

| Onglet        | Contenu                                                                                         | Actions                                                            |
| ------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Users         | Utilisateurs, organisations, dernière connexion, 2FA                                            | Bannir, réactiver, se faire passer pour                            |
| Organizations | Organisations, tenant, data plane, nombre de membres, domaines signés, dernier lot              | Ouvrir, réessayer l'ouverture du tenant si `provisioning` a échoué |
| Data planes   | Planes enregistrés : nom, site, URL, clé publique d'événements, état de `GET /healthz`, version | Enregistrer, désactiver                                            |
| Usage         | Par tenant : runs, temps de calcul, volume, requêtes sur 30 jours                               | Export CSV                                                         |
| Audit         | Le journal d'audit de la plateforme, filtrable par organisation, acteur, action                 | —                                                                  |

## Se faire passer pour

- Bandeau permanent « Impersonating <e-mail> — Stop ».
- Le jeton du plane porte `sub` = l'utilisateur et `act` = l'admin.
- Signer, supprimer l'organisation et transférer la propriété sont refusés pendant l'usurpation.
- Début et fin sont écrits dans l'audit.

## Retiré par rapport à l'app actuelle

`app-config` et l'envoi de notifications globales depuis l'admin. Une annonce produit passe par courriel hors app.
