"use client";

import { OntologyGraph } from "@/components/semforge/ontology-graph";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { domainTitle } from "@/lib/semforge/domain";
import { metricTitle } from "@/lib/semforge/metric-title";
import { trpc } from "@/trpc/client";

type Concept = {
	id: string;
	name: string;
	kind?: string;
	definition: string;
	properties?: Array<{
		id: string;
		name?: string;
		definition?: string;
		datatype?: string;
	}>;
	identifiers?: string[];
	identity?: string;
	streams?: string[];
};

type Relation = {
	id: string;
	from: string;
	to: string;
	statement?: string;
};

type DomainOntology = {
	domain: string;
	version: string;
	ontology_hash?: string;
	bounded_context?: string;
	purpose?: string;
	concepts?: Concept[];
	relations?: Relation[];
	rules?: string[];
	metric_concepts?: Array<{ id: string; name: string; definition: string }>;
	data_contract?: { expects?: string[] };
};

type CanonicalObject = {
	id: string;
	kind: string;
	concept: string;
	grain?: string[];
	attributes?: string[];
	dbt_model?: string;
	ossie_dataset?: string;
};

type CanonicalModel = {
	domain: string;
	version: string;
	canonical_hash?: string;
	objects?: CanonicalObject[];
};

type KnowledgeView = {
	glossary?: {
		note?: string;
		terms?: Array<{ id: string; name: string; definition: string }>;
		correspondences?: Array<{
			from_domain: string;
			to_domain: string;
			from_concept: string;
			to_concept: string;
			relation: string;
		}>;
	};
	domains?: DomainOntology[];
	canonical?: CanonicalModel[];
	graph?: {
		nodes?: Array<{ id: string; kind: string; label?: string }>;
		edges?: Array<{ from: string; to: string }>;
	};
	note?: string;
};

type MappingClaim = {
	kind: string;
	subject: string;
	payload?: { stream?: string };
};

const GLOSSARY_FR: Record<string, { name: string; definition: string }> = {
	organization: {
		name: "Organisation",
		definition:
			"Le tenant qui possède les sources, les domaines et les modèles signés.",
	},
	domain: {
		name: "Domaine",
		definition:
			"Un contexte métier borné. Retenir un domaine active ce contexte.",
	},
	account: {
		name: "Compte",
		definition:
			"Dans Revenus, la partie payante. D’autres domaines peuvent utiliser un autre mot pour une partie liée.",
	},
	metric: {
		name: "Métrique",
		definition:
			"Un calcul signé exposé par Ossie. L’ontologie peut nommer le concept métier ; elle ne fixe pas HT, TTC, remises ou reconnaissance.",
	},
};

function kindLabel(kind?: string): string {
	if (kind === "entity") return "entité";
	if (kind === "fact") return "fait";
	if (kind === "dimension") return "dimension";
	if (kind === "time") return "temps";
	return kind ?? "concept";
}

function frenchCopy(text: string): string {
	return text
		.replace(
			/^Concept candidate named from stream (.+)\.$/,
			"Concept candidat nommé depuis le stream $1.",
		)
		.replace(
			/^Tenant ontology retained from Discovery candidate (.+)\.$/,
			"Ontologie tenant retenue depuis le candidat Discovery $1.",
		)
		.replace(
			/^Row count of (.+)\. The signed Ossie names the calculation\.$/,
			"Nombre de lignes de $1. L’Ossie signé nomme le calcul.",
		)
		.replace(
			/^Identifiers stay distinct\. Discovery does not merge identities\.$/,
			"Les identifiants restent distincts. Discovery ne fusionne pas les identités.",
		)
		.replace(
			/^A figure is read only from signed Gold through query_metric\.$/,
			"Un chiffre se lit uniquement dans le Gold signé via query_metric.",
		)
		.replace(
			/^Stream (.+) stays bound before build\.$/,
			"Le stream $1 reste lié avant la construction.",
		);
}

function latestForDomain<T extends { domain: string; version: string }>(
	items: T[],
	domain: string,
): T | undefined {
	return items
		.filter((item) => item.domain === domain)
		.toSorted((left, right) => right.version.localeCompare(left.version))[0];
}

export function OntologyKnowledgePanel() {
	const domain = useActiveDomain();
	const knowledge = trpc.semforge.ontologyKnowledge.useQuery(undefined, {
		retry: false,
	});
	const ontology = trpc.semforge.ontology.useQuery(undefined, { retry: false });
	const data = knowledge.data as KnowledgeView | undefined;
	const domainView = latestForDomain(data?.domains ?? [], domain);
	const canonicalView = latestForDomain(data?.canonical ?? [], domain);
	const mappingClaims = ((
		ontology.data as { claims?: MappingClaim[] } | undefined
	)?.claims ?? []) as MappingClaim[];
	const conceptName = (conceptId: string) =>
		(domainView?.concepts ?? []).find((concept) => concept.id === conceptId)
			?.name ?? conceptId;
	const streamsForConcept = (conceptId: string) => {
		const fromOntology =
			(domainView?.concepts ?? []).find((concept) => concept.id === conceptId)
				?.streams ?? [];
		const streams = mappingClaims
			.filter(
				(claim) => claim.kind === "concept" && claim.subject === conceptId,
			)
			.map((claim) => claim.payload?.stream)
			.filter((stream): stream is string => Boolean(stream));
		return [...new Set([...fromOntology, ...streams])];
	};
	const graphNodes = (data?.graph?.nodes ?? []).filter(
		(node) =>
			node.id.startsWith(`domain:${domain}:`) ||
			node.id.startsWith(`concept:${domain}:`),
	);
	const graphIds = new Set(graphNodes.map((node) => node.id));
	const graphEdges = (data?.graph?.edges ?? []).filter(
		(edge) => graphIds.has(edge.from) && graphIds.has(edge.to),
	);

	if (knowledge.isPending) {
		return <Skeleton className="h-32" />;
	}

	if (knowledge.isError || !data) {
		return (
			<p className="text-sm text-muted-foreground">
				L’ontologie du domaine n’a pas pu être chargée. Réessayez cette page.
			</p>
		);
	}

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Ontologie métier</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					<p className="text-muted-foreground">
						Ce domaine possède un modèle de connaissance : concepts, relations,
						règles et glossaire. Le mapping vers les sources vient après
						Discover. Rien n’est publié ici.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Graphe du domaine</CardTitle>
				</CardHeader>
				<CardContent>
					<OntologyGraph
						nodes={
							graphNodes.length > 0 ? graphNodes : (data.graph?.nodes ?? [])
						}
						edges={
							graphEdges.length > 0 ? graphEdges : (data.graph?.edges ?? [])
						}
					/>
				</CardContent>
			</Card>

			{domainView ? (
				<Card>
					<CardHeader>
						<CardTitle>
							{domainTitle(domainView.domain, "fr")} {domainView.version}
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						{domainView.ontology_hash ? (
							<p className="font-mono text-xs text-muted-foreground">
								{domainView.ontology_hash}
							</p>
						) : null}
						{domainView.bounded_context ? (
							<p className="text-muted-foreground">
								{domainTitle(domainView.bounded_context, "fr")}
							</p>
						) : null}
						{domainView.purpose ? (
							<p>{frenchCopy(domainView.purpose)}</p>
						) : null}
						<div className="space-y-2">
							{(domainView.concepts ?? []).map((concept) => {
								const object = (canonicalView?.objects ?? []).find(
									(item) => item.concept === concept.id,
								);
								const properties: Array<{
									id: string;
									name: string;
									datatype?: string;
								}> =
									(concept.properties ?? []).length > 0
										? (concept.properties ?? []).map((prop) => ({
												id: prop.id,
												name: prop.name ?? prop.id,
												datatype: prop.datatype,
											}))
										: (object?.attributes ?? []).map((attr) => ({
												id: attr,
												name: attr,
											}));
								const identifiers =
									(concept.identifiers ?? []).length > 0
										? (concept.identifiers ?? [])
										: (object?.grain ?? []).filter((item) => item !== "period");
								return (
									<div key={concept.id} className="space-y-1">
										<p className="font-medium">
											{concept.name}{" "}
											<Badge variant="outline">{kindLabel(concept.kind)}</Badge>
										</p>
										<p className="text-muted-foreground">
											{frenchCopy(concept.definition)}
										</p>
										{properties.length > 0 ? (
											<p className="text-muted-foreground">
												Propriétés :{" "}
												{properties
													.map(
														(prop) =>
															`${prop.name ?? prop.id}${
																prop.datatype ? ` (${prop.datatype})` : ""
															}`,
													)
													.join(" · ")}
											</p>
										) : null}
										{identifiers.length > 0 ? (
											<p className="text-muted-foreground">
												Identifiants : {identifiers.join(" · ")}
											</p>
										) : null}
										<p className="text-muted-foreground">
											Identité : {concept.identity ?? "unresolved"}
											{(concept.streams ?? []).length > 0
												? ` · streams ${(concept.streams ?? []).join(" · ")}`
												: ""}
										</p>
									</div>
								);
							})}
						</div>
						{(domainView.relations ?? []).length > 0 ? (
							<div className="space-y-1">
								<p className="font-medium">Relations</p>
								{(domainView.relations ?? []).map((relation) => (
									<p key={relation.id} className="text-muted-foreground">
										{relation.statement ?? `${relation.from} → ${relation.to}`}
									</p>
								))}
							</div>
						) : null}
						{(domainView.rules ?? []).length > 0 ? (
							<div className="space-y-1">
								<p className="font-medium">Règles</p>
								{(domainView.rules ?? []).map((rule) => (
									<p key={rule} className="text-muted-foreground">
										{frenchCopy(rule)}
									</p>
								))}
							</div>
						) : null}
						{(domainView.metric_concepts ?? []).length > 0 ? (
							<div className="space-y-1">
								<p className="font-medium">Concepts de métrique</p>
								{(domainView.metric_concepts ?? []).map((metric) => (
									<p key={metric.id} className="text-muted-foreground">
										{metricTitle(metric.id, metric.name)}:{" "}
										{frenchCopy(metric.definition)}
									</p>
								))}
							</div>
						) : null}
						{(domainView.data_contract?.expects ?? []).length > 0 ? (
							<div className="space-y-1">
								<p className="font-medium">Contrat de données</p>
								{(domainView.data_contract?.expects ?? []).map((item) => (
									<p key={item} className="text-muted-foreground">
										{frenchCopy(item)}
									</p>
								))}
							</div>
						) : null}
					</CardContent>
				</Card>
			) : (
				<p className="text-sm text-muted-foreground">
					Aucune ontologie n’est encore publiée pour ce domaine. Proposez le
					mapping depuis le catalogue source, puis retenez un domaine.
				</p>
			)}

			<Card>
				<CardHeader>
					<CardTitle>Modèle canonique</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					<p className="text-muted-foreground">
						Le modèle canonique traduit les concepts en dimensions et faits pour
						le calcul. Il est distinct de l’ontologie. Rien n’est publié ici.
					</p>
					{canonicalView?.canonical_hash ? (
						<p className="font-mono text-xs text-muted-foreground">
							{canonicalView.canonical_hash}
						</p>
					) : null}
					{(canonicalView?.objects ?? []).length === 0 ? (
						<p className="text-muted-foreground">
							Aucun modèle canonique n’est encore nommé pour ce domaine.
						</p>
					) : (
						(canonicalView?.objects ?? []).map((item) => {
							const streams = streamsForConcept(item.concept);
							const mapping =
								streams.length > 0 ? streams.join(", ") : "aucun stream encore";
							return (
								<div key={item.id} className="space-y-1">
									<p className="font-medium">
										{conceptName(item.concept)} → {mapping} → {item.id} → Ossie{" "}
										{item.ossie_dataset ?? item.id}{" "}
										<Badge variant="outline">{kindLabel(item.kind)}</Badge>
									</p>
									<p className="text-muted-foreground">
										{(item.attributes ?? []).join(", ")}
									</p>
								</div>
							);
						})
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Glossaire d’entreprise</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{(data.glossary?.terms ?? []).map((term) => {
						const localized = GLOSSARY_FR[term.id];
						return (
							<p key={term.id}>
								<span className="font-medium">
									{localized?.name ?? term.name}.
								</span>{" "}
								<span className="text-muted-foreground">
									{localized?.definition ?? term.definition}
								</span>
							</p>
						);
					})}
					{(data.glossary?.correspondences ?? []).map((item) => (
						<p
							key={`${item.from_domain}:${item.from_concept}:${item.to_domain}:${item.to_concept}`}
						>
							{item.from_domain}.{item.from_concept} ↔ {item.to_domain}.
							{item.to_concept} · {item.relation}. Même identité seulement après
							une décision humaine. Les Gold et les identifiants restent
							distincts.
						</p>
					))}
				</CardContent>
			</Card>
		</div>
	);
}
