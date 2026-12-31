# ADR V2-11 — Ontologie par domaine

**Accepté.** Chaque domaine retenu porte sa propre ontologie de bounded context. Un glossaire d’entreprise mince fixe les termes partagés. Les correspondances entre domaines se déclarent ; elles ne fusionnent pas les modèles.

Une ontologie globale unique est écartée. Elle forcerait un seul sens de `Customer` pour Sales, Finance et Ops, et bloquerait l’évolution des domaines.

Un Data Product de domaine possède ontologie, contrat, médaillon et modèle signé. Voir [ADR V2-20](adr-v2-20-packs-hors-produit.md).
