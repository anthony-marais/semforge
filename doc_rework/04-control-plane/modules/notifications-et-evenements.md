# Notifications et événements

Routeur `notifications`, route `api/plane/events`, dossier `server/notifications/`. Le control plane ne sonde pas le plane pour savoir ce qui a échoué : il est prévenu ([ADR 07](../../02-architecture/decisions/adr-07-file-planificateur-evenements.md)).

## Chaîne

1. Le plane livre un événement signé ([contrat](../../06-contrats/evenements.md)).
2. `server/plane/events.ts` le vérifie et le dédoublonne ([passerelle](../passerelle-plane.md#événements-reçus-eventsts)).
3. `server/notifications/rules.ts` choisit les destinataires et les canaux.
4. `server/notifications/send.ts` écrit les `Notification` et envoie les courriels (Resend).

## Règles de notification

| Événement                                   | Destinataires                                                         | Interne | Courriel                         |
| ------------------------------------------- | --------------------------------------------------------------------- | ------- | -------------------------------- |
| `run.failed` (chargement ou build en ligne) | owner, admin, integrator avec la préférence `failures` ; le demandeur | ✓       | ✓                                |
| `run.failed` (build brouillon)              | Le demandeur                                                          | ✓       |                                  |
| `freshness.late`                            | owner, admin, integrator avec `failures`                              | ✓       | ✓                                |
| `build.published` (brouillon)               | Le demandeur ; owner et admin (« Draft ready to sign »)               | ✓       |                                  |
| `build.published` (en ligne)                | —                                                                     |         |                                  |
| `definition.signed`                         | Tous les membres                                                      | ✓       | owner et admin avec `signatures` |
| `domain.rolled_back`                        | owner, admin, integrator                                              | ✓       | owner, admin                     |
| `tenant.erased`                             | L'ancien owner (adresse gardée dans l'audit de suppression)           |         | ✓                                |

Anti-bruit : un seul courriel d'échec par domaine ou connexion tant qu'aucun succès n'a eu lieu depuis ; les échecs suivants restent dans la cloche.

## Courriels

Gabarits React Email dans `server/notifications/emails/` : invitation, vérification, réinitialisation, échec, retard, signature, retour arrière, organisation supprimée, effacement terminé. Chaque courriel lié à des chiffres renvoie vers l'écran ; il ne contient aucun montant.

## Procédures

| Procédure                                        | Rôle                                                |
| ------------------------------------------------ | --------------------------------------------------- |
| `list`, `unreadCount`, `markRead`, `markAllRead` | Le destinataire                                     |
| `prefs`, `updatePrefs`                           | Le membre, pour lui-même (`failures`, `signatures`) |

## v1.1

- Abonnement à un rapport (`ReportMailSubscription`) : après `build.published` en ligne, un courriel avec le lien du rapport, puis le PDF quand le rendu serveur existera (R11).
- Seuils (`MetricThresholdRule`) : évalués après `build.published` en ligne par `metrics.query` ; une règle franchie notifie une fois par lot.

## Tests

- Un événement rejoué deux fois ne crée qu'une notification.
- Une signature invalide est refusée sans effet.
- Un `reader` ne reçoit jamais de notification d'échec technique.
