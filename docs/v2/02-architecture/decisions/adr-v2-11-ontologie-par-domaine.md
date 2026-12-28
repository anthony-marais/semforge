# ADR V2-11 — Ontologie par domaine

**Accepté.** Chaque pack porte sa propre ontologie de bounded context. Un glossaire d’entreprise mince fixe les termes partagés. Les correspondances entre domaines se déclarent ; elles ne fusionnent pas les modèles.

Une ontologie globale unique est écartée. Elle forcerait un seul sens de `Customer` pour Sales, Finance et Ops, et bloquerait l’évolution des packs.

`saas_revenue` et `ops_health` restent deux ontologies. Un Data Product de domaine possède ontologie, contrat, médaillon et Ossie signé.
