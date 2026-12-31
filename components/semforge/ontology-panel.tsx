"use client";

import { useState } from "react";
import { toast } from "sonner";

import Link from "@/components/routing/link";
import { OntologyGraph } from "@/components/semforge/ontology-graph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { domainTitle } from "@/lib/semforge/domain";
import { trpc } from "@/trpc/client";

type Claim = {
	id: string;
	kind: string;
	subject: string;
	status: string;
	payload?: {
		columns?: string[];
		types?: Record<string, string>;
		stream?: string;
		input?: string;
		left_stream?: string;
		right_stream?: string;
		left_concept?: string;
		right_concept?: string;
		relation?: string;
	};
	evidence?: {
		method?: string;
		reason?: string;
		bronze?: boolean;
		connector?: string;
		hint?: string;
		columns?: string[];
	};
	provenance?: {
		connector?: string | null;
		stream?: string | null;
		hint?: string | null;
		method?: string | null;
		bronze?: boolean | null;
	};
	confidence?: number;
};

type DomainCandidate = {
	id: string;
	status?: string;
	concepts?: Array<{
		id: string;
		name?: string;
		streams?: string[];
		properties?: Array<{ id: string; name?: string; datatype?: string }>;
		identifiers?: string[];
		identity?: string;
	}>;
	relations?: Array<{
		id: string;
		from: string;
		to: string;
		statement?: string;
	}>;
	mappings?: Array<{
		stream?: string;
		column?: string;
		concept?: string;
		property?: string;
	}>;
	questions?: string[];
	streams?: string[];
	reference_streams?: string[];
	role?: string;
	name?: string;
	evidence?: {
		method?: string;
		reason?: string;
		hubs_excluded?: string[];
	};
	confidence?: number;
	installable?: boolean;
	pack?: string | null;
};

function candidateRoleLabel(role: string | undefined): string {
	if (role === "reference") return "référence";
	return "domaine";
}

function candidateMethodLabel(method: string | undefined): string | null {
	if (method === "catalog_fk") return "clés étrangères du catalogue";
	if (method === "id_column") return "colonnes identifiant";
	return method ?? null;
}

function candidateReasonLabel(reason: string | undefined): string | null {
	if (reason === "shared reference stream")
		return "stream de référence partagé";
	if (
		reason === "streams linked by foreign keys or identifiers, hubs kept aside"
	) {
		return "streams liés par clés, hubs tenus à part";
	}
	return reason ?? null;
}

type GraphNode = { id: string; kind: string; label?: string };

type OntologyView = {
	claims?: Claim[];
	domain_candidates?: DomainCandidate[];
	ossie_draft?: {
		datasets?: Array<{
			name: string;
			source?: string;
			fields?: Array<{ name: string; datatype?: string }>;
		}>;
	} | null;
	graph?: {
		nodes?: GraphNode[];
		edges?: Array<{ from: string; to: string }>;
	};
	activated?: boolean;
	published?: boolean;
	note?: string;
};

const RELATION_LABELS: Record<string, string> = {
	same: "Même identité",
	narrower: "Plus étroit",
	unresolved: "Encore ouvert",
};

function claimStatusLabel(status: string | undefined): string {
	if (!status || status === "draft") return "brouillon";
	if (status === "verified") return "vérifié";
	if (status === "rejected") return "rejeté";
	return status;
}

function relationLabel(relation: string | undefined): string | null {
	if (!relation) {
		return null;
	}
	return RELATION_LABELS[relation] ?? relation;
}

function claimWhy(claim: Claim): string {
	const parts = [
		relationLabel(claim.payload?.relation),
		typeof claim.confidence === "number"
			? `confiance ${claim.confidence}`
			: null,
		claim.provenance?.hint ? `hint ${claim.provenance.hint}` : null,
		claim.provenance?.method ? `méthode ${claim.provenance.method}` : null,
		claim.evidence?.method ? `méthode ${claim.evidence.method}` : null,
		claim.provenance?.bronze === true || claim.evidence?.bronze === true
			? "preuve Bronze"
			: null,
		claim.provenance?.bronze === false || claim.evidence?.bronze === false
			? "Bronze absent"
			: null,
		claim.evidence?.reason ?? null,
	];
	return parts
		.filter((part, index, all) => part && all.indexOf(part) === index)
		.join(" · ");
}

export function OntologyPanel({
	onActivate,
}: {
	onActivate?: (pack: string) => void;
}) {
	const utils = trpc.useUtils();
	const domain = useActiveDomain();
	const connections = trpc.semforge.connections.useQuery(undefined, {
		retry: false,
	});
	const ontology = trpc.semforge.ontology.useQuery(undefined, { retry: false });
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	const identity = trpc.semforge.identity.useQuery(
		{ domain },
		{ enabled: Boolean(domain), retry: false },
	);
	const identityPairs =
		(
			identity.data as
				| {
						pairs?: Array<{
							left_id: string;
							right_id: string;
							relation: string;
						}>;
				  }
				| undefined
		)?.pairs ?? [];
	const propose = trpc.semforge.proposeOntology.useMutation({
		onSuccess: async () => {
			await utils.semforge.ontology.invalidate();
			toast.success("Mapping proposé. Rien n’a été activé.");
		},
		onError: (error) => toast.error(error.message),
	});
	const retain = trpc.semforge.retainDomain.useMutation({
		onSuccess: async (result) => {
			await Promise.all([
				utils.semforge.ontology.invalidate(),
				utils.semforge.domains.invalidate(),
				utils.semforge.definition.invalidate(),
				utils.semforge.ontologyKnowledge.invalidate(),
			]);
			toast.success("Domaine retenu. Le modèle tenant est un brouillon.");
			const domain =
				result && typeof result === "object" && "domain" in result
					? String((result as { domain: string }).domain)
					: "";
			if (domain) onActivate?.(domain);
		},
		onError: (error) => toast.error(error.message),
	});
	const data = (propose.data ?? ontology.data) as OntologyView | undefined;
	const retained = new Set(
		((domains.data as Array<{ domain?: string }> | undefined) ?? [])
			.map((row) => row.domain)
			.filter((item): item is string => Boolean(item)),
	);
	const claims = data?.claims ?? [];
	const schemas = claims.filter((claim) => claim.kind === "schema");
	const bindings = claims.filter((claim) => claim.kind === "binding");
	const correspondences = claims.filter(
		(claim) => claim.kind === "correspondence",
	);
	const [selected, setSelected] = useState<string | null>(null);
	const catalogEmpty = !(
		(connections.data as
			| Array<{ selected_stream_count?: number; last_load_at?: string | null }>
			| undefined) ?? []
	).some(
		(row) => (row.selected_stream_count ?? 0) > 0 || Boolean(row.last_load_at),
	);
	const selectedNode = (data?.graph?.nodes ?? []).find(
		(node) => node.id === selected,
	);
	const selectedClaim = claims.find(
		(claim) =>
			claim.id === selected ||
			claim.subject === selectedNode?.label ||
			claim.subject === selected,
	);
	const selectedCorrespondences = correspondences.filter((claim) => {
		const stream = selectedNode?.label ?? selected;
		return (
			claim.id === selected ||
			claim.payload?.left_stream === stream ||
			claim.payload?.right_stream === stream
		);
	});

	if ((ontology.isPending && !data) || connections.isPending) {
		return <Skeleton className="h-32" />;
	}

	return (
		<div className="space-y-4">
			{catalogEmpty ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>
							Aucune source découverte. Cataloguez les streams avant de proposer
							les domaines.
						</p>
						<Link href="/dashboard/setup?step=sources" className="underline">
							Retour à Sources
						</Link>
					</CardContent>
				</Card>
			) : null}
			<Card>
				<CardHeader>
					<CardTitle>Mapping des sources</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					<p className="text-muted-foreground">
						Domain Discovery lit le catalogue de la source et propose des
						domaines candidats. Le mapping lie ensuite les streams aux concepts.
						Une personne retient un domaine. Rien n’est publié ici.
					</p>
					<Button
						onClick={() => propose.mutate()}
						disabled={propose.isPending || catalogEmpty}
					>
						{propose.isPending ? "Profilage…" : "Proposer domaines et mapping"}
					</Button>
				</CardContent>
			</Card>

			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<Card>
					<CardHeader>
						<CardTitle>Graphe schéma et domaine</CardTitle>
					</CardHeader>
					<CardContent>
						<OntologyGraph
							nodes={data?.graph?.nodes ?? []}
							edges={data?.graph?.edges ?? []}
							selected={selected}
							onSelect={setSelected}
						/>
					</CardContent>
				</Card>
				<Card>
					<CardHeader>
						<CardTitle>Inspecteur</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						{selectedNode ? (
							<>
								<p className="font-medium">
									{selectedNode.label ?? selectedNode.id}
								</p>
								<Badge variant="outline">
									{selectedNode.kind === "stream"
										? "stream"
										: selectedNode.kind === "concept"
											? "concept"
											: selectedNode.kind === "domain"
												? "domaine"
												: selectedNode.kind === "pack"
													? "pack"
													: selectedNode.kind === "source"
														? "source"
														: selectedNode.kind}
								</Badge>
								{selectedClaim ? (
									<>
										<p>
											{selectedClaim.subject}{" "}
											<Badge variant="outline">
												{claimStatusLabel(selectedClaim.status)}
											</Badge>
										</p>
										{claimWhy(selectedClaim) ? (
											<p className="text-muted-foreground">
												{claimWhy(selectedClaim)}
											</p>
										) : null}
										{(selectedClaim.payload?.columns ?? []).length > 0 ? (
											<p className="text-muted-foreground">
												{(selectedClaim.payload?.columns ?? [])
													.map((column) => {
														const datatype =
															selectedClaim.payload?.types?.[column];
														return datatype
															? `${column} (${datatype})`
															: column;
													})
													.join(" · ")}
											</p>
										) : null}
										{selectedClaim.payload?.stream ? (
											<p className="text-muted-foreground">
												Stream {selectedClaim.payload.stream}
											</p>
										) : null}
										{selectedClaim.payload?.relation ? (
											<p className="text-muted-foreground">
												{relationLabel(selectedClaim.payload.relation)}
												{selectedClaim.payload.left_stream &&
												selectedClaim.payload.right_stream
													? ` · ${selectedClaim.payload.left_stream} ↔ ${selectedClaim.payload.right_stream}`
													: ""}
											</p>
										) : null}
										{selectedClaim.evidence?.reason ? (
											<p className="text-muted-foreground">
												{selectedClaim.evidence.reason}
											</p>
										) : null}
										{selectedClaim.kind !== "correspondence" &&
										selectedCorrespondences.length > 0
											? selectedCorrespondences.map((claim) => (
													<p key={claim.id} className="text-muted-foreground">
														{claim.payload?.left_stream} ↔{" "}
														{claim.payload?.right_stream} ·{" "}
														{relationLabel(claim.payload?.relation)}
													</p>
												))
											: null}
									</>
								) : selectedCorrespondences.length > 0 ? (
									selectedCorrespondences.map((claim) => (
										<div key={claim.id} className="space-y-1">
											<p>
												{claim.payload?.left_stream} ↔{" "}
												{claim.payload?.right_stream}{" "}
												<Badge variant="outline">
													{relationLabel(claim.payload?.relation) ??
														claimStatusLabel(claim.status)}
												</Badge>
											</p>
											{claimWhy(claim) ? (
												<p className="text-muted-foreground">
													{claimWhy(claim)}
												</p>
											) : null}
										</div>
									))
								) : (
									<p className="text-muted-foreground">
										Pas de claim supplémentaire sur ce nœud.
									</p>
								)}
							</>
						) : (
							<p className="text-muted-foreground">
								Sélectionnez un nœud pour inspecter son schéma, son stream ou
								son domaine.
							</p>
						)}
					</CardContent>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Schémas détectés</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{schemas.length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de schéma. Connectez une source, puis proposez le
							mapping.
						</p>
					) : (
						schemas.map((claim) => (
							<div key={claim.id} className="space-y-1">
								<p className="font-medium">
									{claim.subject}{" "}
									<Badge variant="outline">
										{claimStatusLabel(claim.status)}
									</Badge>
								</p>
								{claimWhy(claim) ? (
									<p className="text-muted-foreground">{claimWhy(claim)}</p>
								) : null}
								<p className="text-muted-foreground">
									{(claim.payload?.columns ?? [])
										.map((column) => {
											const datatype = claim.payload?.types?.[column];
											return datatype ? `${column} (${datatype})` : column;
										})
										.join(" · ")}
								</p>
							</div>
						))
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Correspondances</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{correspondences.length === 0 && identityPairs.length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de correspondance d’identité.
						</p>
					) : (
						correspondences.map((claim) => {
							const decided = identityPairs.find(
								(pair) =>
									pair.left_id === claim.payload?.left_stream &&
									pair.right_id === claim.payload?.right_stream,
							);
							return (
								<p key={claim.id}>
									{claim.payload?.left_stream} ↔ {claim.payload?.right_stream}{" "}
									<Badge variant="outline">
										{relationLabel(
											decided?.relation ?? claim.payload?.relation,
										) ?? claimStatusLabel(claim.status)}
									</Badge>
									{claimWhy(claim) ? (
										<span className="text-muted-foreground">
											{" "}
											· {claimWhy(claim)}
										</span>
									) : null}
								</p>
							);
						})
					)}
					{identityPairs
						.filter(
							(pair) =>
								!correspondences.some(
									(claim) =>
										claim.payload?.left_stream === pair.left_id &&
										claim.payload?.right_stream === pair.right_id,
								),
						)
						.map((pair) => (
							<p key={`${pair.left_id}-${pair.right_id}`}>
								{pair.left_id} ↔ {pair.right_id}{" "}
								<Badge variant="outline">
									{relationLabel(pair.relation) ?? pair.relation}
								</Badge>
							</p>
						))}
					<p className="text-muted-foreground">
						Les identifiants restent séparés tant qu’une décision humaine n’est
						pas prise. Même identité n’est retenu qu’après cette décision.
						Aucune fusion Gold.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Liaisons proposées</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{bindings.length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de liaison proposée.
						</p>
					) : (
						bindings.map((claim) => (
							<p key={claim.id}>
								{claim.subject}
								{claim.payload?.stream
									? ` → ${claim.payload.stream}`
									: " → non lié"}{" "}
								<Badge variant="outline">
									{claimStatusLabel(claim.status)}
								</Badge>
								{claimWhy(claim) ? (
									<span className="text-muted-foreground">
										{" "}
										· {claimWhy(claim)}
									</span>
								) : null}
							</p>
						))
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Domaines candidats</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{(data?.domain_candidates ?? []).length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de domaine candidat. Proposez le mapping depuis le
							catalogue source.
						</p>
					) : (
						(data?.domain_candidates ?? []).map((candidate) => (
							<div key={candidate.id} className="space-y-1">
								<p className="font-medium">
									{candidate.name || domainTitle(candidate.id, "fr")}{" "}
									<Badge variant="outline">
										{claimStatusLabel(candidate.status)}
									</Badge>{" "}
									<Badge variant="outline">
										{candidateRoleLabel(candidate.role)}
									</Badge>
								</p>
								<p className="text-muted-foreground">
									Streams : {(candidate.streams ?? []).join(", ") || "aucun"}
									{typeof candidate.confidence === "number"
										? ` · confiance ${candidate.confidence}`
										: ""}
								</p>
								{(candidate.reference_streams ?? []).length > 0 ? (
									<p className="text-muted-foreground">
										Références :{" "}
										{(candidate.reference_streams ?? []).join(", ")}
									</p>
								) : null}
								<p className="text-muted-foreground">
									{[
										candidateMethodLabel(candidate.evidence?.method),
										(candidate.evidence?.hubs_excluded ?? []).length > 0
											? `hubs exclus : ${(candidate.evidence?.hubs_excluded ?? []).join(", ")}`
											: null,
										candidateReasonLabel(candidate.evidence?.reason),
									]
										.filter(Boolean)
										.join(" · ") || "Preuve Discovery indisponible."}
								</p>
								<p className="text-muted-foreground">
									Concepts :{" "}
									{(candidate.concepts ?? [])
										.map((concept) => concept.name ?? concept.id)
										.join(", ") || "aucun"}
								</p>
								<p className="text-muted-foreground">
									Propriétés :{" "}
									{(candidate.concepts ?? [])
										.flatMap((concept) =>
											(concept.properties ?? []).map(
												(prop) =>
													`${concept.id}.${prop.name ?? prop.id}${
														concept.identifiers?.includes(prop.name ?? "")
															? " (id)"
															: ""
													}`,
											),
										)
										.join(", ") || "aucune"}
								</p>
								<p className="text-muted-foreground">
									Liens :{" "}
									{(candidate.relations ?? [])
										.map((relation) => `${relation.from} → ${relation.to}`)
										.join(", ") || "aucun"}
								</p>
								<p className="text-muted-foreground">
									Mappings : {(candidate.mappings ?? []).length} colonnes ·
									identité{" "}
									{(candidate.concepts ?? [])
										.map((concept) => concept.identity ?? "unresolved")
										.join(", ") || "unresolved"}
								</p>
								{(candidate.questions ?? []).length > 0 ? (
									<p className="text-muted-foreground">
										Questions :{" "}
										{(candidate.questions ?? []).slice(0, 4).join(" · ")}
									</p>
								) : null}
								<p className="text-muted-foreground">
									Retenir compile l’ontologie, le canonique, dbt et Ossie de ce
									tenant. Rien n’est publié.
								</p>
								{retained.has(candidate.id) ? (
									<p className="text-muted-foreground">
										Déjà retenu. Ouvrez l’étape Domaine pour le lier.
									</p>
								) : (
									<Button
										disabled={retain.isPending}
										onClick={() => retain.mutate({ candidateId: candidate.id })}
									>
										Retenir ce domaine
									</Button>
								)}
							</div>
						))
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Brouillon Ossie</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{(data?.ossie_draft?.datasets ?? []).length === 0 ? (
						<p className="text-muted-foreground">
							Pas encore de modèle brouillon.
						</p>
					) : (
						(data?.ossie_draft?.datasets ?? []).map((dataset) => (
							<p key={dataset.name}>
								{dataset.name}
								{dataset.source ? ` · ${dataset.source}` : ""} ·{" "}
								{(dataset.fields ?? []).map((field) => field.name).join(", ")}
							</p>
						))
					)}
				</CardContent>
			</Card>
		</div>
	);
}
