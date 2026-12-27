"use client";

import { useState } from "react";
import { toast } from "sonner";

import Link from "@/components/routing/link";
import { PackMark } from "@/components/semforge/connector-mark";
import { OntologyGraph } from "@/components/semforge/ontology-graph";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
	};
	evidence?: {
		method?: string;
		reason?: string;
		bronze?: boolean;
		connector?: string;
	};
};

type Candidate = {
	pack: string;
	version: string;
	inputs?: string[];
	streams?: string[];
	missing_inputs?: string[];
};

type GraphNode = { id: string; kind: string; label?: string };

type OntologyView = {
	claims?: Claim[];
	pack_candidates?: Candidate[];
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

export function OntologyPanel({
	onActivate,
}: {
	onActivate?: (pack: string) => void;
}) {
	const utils = trpc.useUtils();
	const connections = trpc.semforge.connections.useQuery(undefined, {
		retry: false,
	});
	const ontology = trpc.semforge.ontology.useQuery(undefined, { retry: false });
	const propose = trpc.semforge.proposeOntology.useMutation({
		onSuccess: async () => {
			await utils.semforge.ontology.invalidate();
			toast.success("Ontology draft proposed. Nothing was activated.");
		},
		onError: (error) => toast.error(error.message),
	});
	const data = (propose.data ?? ontology.data) as OntologyView | undefined;
	const claims = data?.claims ?? [];
	const schemas = claims.filter((claim) => claim.kind === "schema");
	const bindings = claims.filter((claim) => claim.kind === "binding");
	const [selected, setSelected] = useState<string | null>(null);
	const bronzeEmpty = !(
		(connections.data as Array<{ last_load_at?: string | null }> | undefined) ??
		[]
	).some((row) => Boolean(row.last_load_at));
	const selectedNode = (data?.graph?.nodes ?? []).find(
		(node) => node.id === selected,
	);
	const selectedClaim = claims.find(
		(claim) =>
			claim.id === selected ||
			claim.subject === selectedNode?.label ||
			claim.subject === selected,
	);

	if ((ontology.isPending && !data) || connections.isPending) {
		return <Skeleton className="h-32" />;
	}

	const choosePack = (pack: string) => {
		toast.success(
			`${pack} is ready in the pack catalog. Nothing was activated.`,
		);
		onActivate?.(pack);
	};

	return (
		<div className="space-y-4">
			{bronzeEmpty ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>Bronze is empty. Load a source before proposing the ontology.</p>
						<Link href="/dashboard/setup?step=sources" className="underline">
							Back to Sources
						</Link>
					</CardContent>
				</Card>
			) : null}
			<Card>
				<CardHeader>
					<CardTitle>Ontology draft</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					<p className="text-muted-foreground">
						The proposer reads schemas and Bronze, then draws sources, streams,
						concepts, and candidate packs. A person installs a pack. Nothing is
						published here.
					</p>
					<Button
						onClick={() => propose.mutate()}
						disabled={propose.isPending || bronzeEmpty}
					>
						{propose.isPending ? "Profiling…" : "Propose ontology"}
					</Button>
					{data?.note ? (
						<p className="text-muted-foreground">{data.note}</p>
					) : null}
				</CardContent>
			</Card>

			<div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<Card>
					<CardHeader>
						<CardTitle>Schema and domain graph</CardTitle>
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
						<CardTitle>Inspector</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						{selectedNode ? (
							<>
								<p className="font-medium">
									{selectedNode.label ?? selectedNode.id}
								</p>
								<Badge variant="outline">{selectedNode.kind}</Badge>
								{selectedClaim ? (
									<>
										<p>
											{selectedClaim.subject}{" "}
											<Badge variant="outline">{selectedClaim.status}</Badge>
										</p>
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
										{selectedClaim.evidence?.reason ? (
											<p className="text-muted-foreground">
												{selectedClaim.evidence.reason}
											</p>
										) : null}
									</>
								) : (
									<p className="text-muted-foreground">
										No extra claim on this node.
									</p>
								)}
							</>
						) : (
							<p className="text-muted-foreground">
								Select a node to inspect its schema, stream, or pack.
							</p>
						)}
					</CardContent>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Detected schemas</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{schemas.length === 0 ? (
						<p className="text-muted-foreground">
							No schema draft yet. Connect and load sources first.
						</p>
					) : (
						schemas.map((claim) => (
							<div key={claim.id} className="space-y-1">
								<p className="font-medium">
									{claim.subject}{" "}
									<Badge variant="outline">{claim.status}</Badge>
								</p>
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
					<CardTitle>Proposed bindings</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{bindings.length === 0 ? (
						<p className="text-muted-foreground">No binding proposed yet.</p>
					) : (
						bindings.map((claim) => (
							<p key={claim.id}>
								{claim.subject}
								{claim.payload?.stream
									? ` → ${claim.payload.stream}`
									: " → unbound"}{" "}
								<Badge variant="outline">{claim.status}</Badge>
								{claim.evidence?.method ? (
									<span className="text-muted-foreground">
										{" "}
										· {claim.evidence.method}
									</span>
								) : null}
								{claim.evidence?.reason ? (
									<span className="text-muted-foreground">
										{" "}
										· {claim.evidence.reason}
									</span>
								) : null}
							</p>
						))
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Candidate domains</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{(data?.pack_candidates ?? []).length === 0 ? (
						<p className="text-muted-foreground">No pack candidate yet.</p>
					) : (
						(data?.pack_candidates ?? []).map((candidate) => (
							<div
								key={`${candidate.pack}-${candidate.version}`}
								className="flex flex-wrap items-center justify-between gap-2"
							>
								<div className="flex items-start gap-2">
									<PackMark id={candidate.pack} size="sm" />
									<div>
										<p className="font-medium">
											{candidate.pack} {candidate.version}
										</p>
										<p className="text-muted-foreground">
											Streams: {(candidate.streams ?? []).join(", ") || "none"}
											{(candidate.missing_inputs ?? []).length > 0
												? ` · missing ${candidate.missing_inputs?.join(", ")}`
												: ""}
										</p>
									</div>
								</div>
								<Button onClick={() => choosePack(candidate.pack)}>
									Activate
								</Button>
							</div>
						))
					)}
					<p className="text-muted-foreground">
						Activate opens the pack catalog with this candidate. Install is the
						only activation door. Publication: none.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Draft Ossie</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					{(data?.ossie_draft?.datasets ?? []).length === 0 ? (
						<p className="text-muted-foreground">No draft model yet.</p>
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
