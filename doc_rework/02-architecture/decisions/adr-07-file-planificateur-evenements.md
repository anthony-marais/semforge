# ADR 07 — File, planificateur et événements dans Postgres

Statut : proposé. Étend l'ADR 0001.

## Contexte

La file `plane_meta.runs` (verrou `FOR UPDATE SKIP LOCKED`, battement de cœur, reprise avec attente croissante, prise équitable par organisation) fonctionne. Trois besoins restaient sans réponse simple :

- enchaîner des chargements puis un build (le parcours « un clic » est orchestré aujourd'hui par le control plane, qui sonde) ;
- planifier un rafraîchissement sans dépendre du SaaS ;
- prévenir le SaaS d'un échec survenu hors de toute action utilisateur.

## Décision

- **Dépendances** : un run porte `depends_on` (liste d'identifiants). Le worker ne prend pas un run dont une dépendance n'est pas terminée ; si une dépendance échoue, le run échoue en `UPSTREAM_FAILED`.
- **Rafraîchissement** : une requête `refresh` crée un `load` par connexion liée et un `build live` qui en dépend.
- **Planificateur** : une boucle du worker, toutes les 30 secondes, lit `plane.schedules` et crée les rafraîchissements dus. Il tourne là où sont les données, y compris en site client.
- **Outbox** : chaque changement d'état qui intéresse le SaaS écrit un événement dans `plane.outbox` dans la même transaction. Le worker les livre au control plane en webhook signé, avec reprises.

Pas de bus d'événements, pas de cron côté SaaS, pas de sondage des échecs.

## Conséquences

- Un seul processus d'arrière-plan à surveiller : `plane-worker`.
- Le control plane devient réactif aux événements ; ses écrans ne sondent que les runs affichés.
- La livraison est « au moins une fois » : le control plane dédoublonne par identifiant d'événement.

## Revoir quand

Plus de ~50 runs par seconde ou plusieurs workers sur des machines différentes avec une contention mesurée : regarder une file dédiée.
