"use client";

import NiceModal from "@ebay/nice-modal-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useActiveDomain, useSetActiveDomain } from "@/hooks/use-active-domain";
import {
	usePathname,
	useRouter,
	useSearchParams,
} from "@/hooks/use-app-navigation";
import { compileDomainId, domainTitle } from "@/lib/semforge/domain";
import { trpc } from "@/trpc/client";

type DomainCandidate = {
	id: string;
	name?: string;
	proposed_id?: string;
	proposed_split?: string[];
	retained?: boolean;
	role?: string;
	streams?: string[];
	reference_streams?: string[];
	evidence?: {
		method?: string;
		reason?: string;
		hubs_excluded?: string[];
	};
	concepts?: Array<{ name?: string; id: string }>;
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

function CandidateReshape({
	candidate,
	others,
	disabled,
	onSplit,
	onMerge,
	onMove,
}: {
	candidate: DomainCandidate;
	others: DomainCandidate[];
	disabled: boolean;
	onSplit: (streams: string[], name: string) => void;
	onMerge: (targetId: string) => void;
	onMove: (stream: string, targetId: string) => void;
}) {
	const streams = candidate.streams ?? [];
	const [splitStream, setSplitStream] = useState(streams[0] ?? "");
	const [splitName, setSplitName] = useState(
		`${candidate.name || candidate.id} split`,
	);
	const [mergeTarget, setMergeTarget] = useState(others[0]?.id ?? "");
	const [moveStream, setMoveStream] = useState(streams[0] ?? "");
	const [moveTarget, setMoveTarget] = useState(others[0]?.id ?? "");

	return (
		<div className="space-y-2">
			{streams.length > 1 ? (
				<div className="flex flex-wrap items-end gap-2">
					<label className="space-y-1 text-xs">
						Stream à scinder
						<select
							className="block h-8 rounded-md border border-border bg-background px-2 text-sm"
							value={splitStream}
							onChange={(event) => setSplitStream(event.target.value)}
						>
							{streams.map((stream) => (
								<option key={stream} value={stream}>
									{stream}
								</option>
							))}
						</select>
					</label>
					<Input
						aria-label={`Nom du candidat scindé ${candidate.id}`}
						placeholder="Nom du nouveau candidat"
						value={splitName}
						onChange={(event) => setSplitName(event.target.value)}
					/>
					<Button
						variant="outline"
						disabled={disabled || !splitStream || !splitName.trim()}
						onClick={() => onSplit([splitStream], splitName.trim())}
					>
						Scinder
					</Button>
				</div>
			) : null}
			{others.length > 0 ? (
				<div className="flex flex-wrap items-end gap-2">
					<label className="space-y-1 text-xs">
						Fusionner avec
						<select
							className="block h-8 rounded-md border border-border bg-background px-2 text-sm"
							value={mergeTarget}
							onChange={(event) => setMergeTarget(event.target.value)}
						>
							{others.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name || item.id}
								</option>
							))}
						</select>
					</label>
					<Button
						variant="outline"
						disabled={disabled || !mergeTarget}
						onClick={() => onMerge(mergeTarget)}
					>
						Fusionner
					</Button>
				</div>
			) : null}
			{others.length > 0 && streams.length > 0 ? (
				<div className="flex flex-wrap items-end gap-2">
					<label className="space-y-1 text-xs">
						Stream à déplacer
						<select
							className="block h-8 rounded-md border border-border bg-background px-2 text-sm"
							value={moveStream}
							onChange={(event) => setMoveStream(event.target.value)}
						>
							{streams.map((stream) => (
								<option key={stream} value={stream}>
									{stream}
								</option>
							))}
						</select>
					</label>
					<label className="space-y-1 text-xs">
						Vers
						<select
							className="block h-8 rounded-md border border-border bg-background px-2 text-sm"
							value={moveTarget}
							onChange={(event) => setMoveTarget(event.target.value)}
						>
							{others.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name || item.id}
								</option>
							))}
						</select>
					</label>
					<Button
						variant="outline"
						disabled={disabled || !moveStream || !moveTarget}
						onClick={() => onMove(moveStream, moveTarget)}
					>
						Déplacer
					</Button>
				</div>
			) : null}
		</div>
	);
}

type DomainRow = {
	domain?: string;
	state?: string;
	signed_version?: number | null;
	draft_batch?: string | null;
};

export function RetainDomainPanel({
	onRetained,
}: {
	onRetained?: (domain: string) => void;
}) {
	const utils = trpc.useUtils();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const currentDomain = useActiveDomain();
	const setDomain = useSetActiveDomain();
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const ontology = trpc.semforge.ontology.useQuery(undefined, { retry: false });
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	const canForget = Boolean(context.data?.canSign);
	const reshape = trpc.semforge.reshapeDomain.useMutation({
		onSuccess: async () => {
			await utils.semforge.ontology.invalidate();
			toast.success("Candidat mis à jour. Rien n’est retenu.");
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
			const domain =
				result && typeof result === "object" && "domain" in result
					? String((result as { domain: string }).domain)
					: "";
			if (domain) setDomain(domain);
			toast.success("Domaine retenu. Rien n’est publié.");
			if (domain) onRetained?.(domain);
		},
		onError: (error) => toast.error(error.message),
	});
	const forget = trpc.semforge.forgetDomain.useMutation();
	const reset = trpc.semforge.resetDomains.useMutation();
	const candidates = ((
		ontology.data as { domain_candidates?: DomainCandidate[] } | undefined
	)?.domain_candidates ?? []) as DomainCandidate[];
	const domainRows = (domains.data as DomainRow[] | undefined) ?? [];
	const active = domainRows.filter(
		(row) => row.state === "active" && row.domain,
	);
	const retained = new Set(
		domainRows
			.map((row) => row.domain)
			.filter((item): item is string => Boolean(item)),
	);
	const retainedCandidate = (candidate: DomainCandidate) => {
		if (candidate.retained) return true;
		const compiled = compileDomainId(candidate);
		return (
			retained.has(candidate.id) ||
			retained.has(compiled) ||
			retained.has(compiled.replaceAll("-", "_"))
		);
	};

	const refreshAfterForget = async () => {
		await utils.semforge.invalidate();
	};

	const clearViewedDomain = () => {
		try {
			window.sessionStorage.removeItem("semforge.viewedDomain");
		} catch {
			// Private mode can block sessionStorage. The URL still carries the step.
		}
		const params = new URLSearchParams(searchParams.toString());
		params.delete("domain");
		const query = params.toString();
		void router.replace(query ? `${pathname}?${query}` : pathname);
	};

	const confirmForget = (domain: string) => {
		void NiceModal.show(ConfirmationModal, {
			title: `Retirer ${domainTitle(domain, "fr")} ?`,
			message:
				"Le modèle, les brouillons, les signatures et le Gold de ce domaine sont supprimés. Les sources restent. Le candidat redevient retenable.",
			cancelLabel: "Annuler",
			confirmLabel: "Retirer",
			destructive: true,
			onConfirm: async () => {
				await forget.mutateAsync({ domain });
				await refreshAfterForget();
				const remaining = active
					.map((row) => row.domain)
					.filter((item): item is string => Boolean(item) && item !== domain);
				if (currentDomain === domain) {
					if (remaining[0]) setDomain(remaining[0]);
					else clearViewedDomain();
				}
				toast.success("Domaine retiré. Les sources restent.");
			},
		});
	};

	const confirmReset = () => {
		void NiceModal.show(ConfirmationModal, {
			title: "Tout retirer et repartir de zéro ?",
			message:
				"Tous les domaines retenus sont supprimés, y compris les versions signées et le Gold. Les sources et le catalogue restent. Vous pourrez retenir un candidat à nouveau.",
			cancelLabel: "Annuler",
			confirmLabel: "Tout retirer",
			destructive: true,
			onConfirm: async () => {
				await reset.mutateAsync();
				await refreshAfterForget();
				clearViewedDomain();
				toast.success("Domaines retirés. Les sources restent.");
			},
		});
	};

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Domaines retenus</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{active.length === 0 ? (
						<p className="text-muted-foreground">
							Aucun domaine retenu. Choisissez un candidat Discovery.
						</p>
					) : (
						active.map((row) => {
							const domain = row.domain ?? "";
							return (
								<div
									key={domain}
									className="flex flex-wrap items-center justify-between gap-2"
								>
									<p>
										{domainTitle(domain, "fr")} · retenu
										{row.signed_version
											? ` · signé v${row.signed_version}`
											: " · brouillon privé jusqu’à signature"}
									</p>
									{canForget ? (
										<Button
											variant="outline"
											disabled={forget.isPending || reset.isPending}
											onClick={() => confirmForget(domain)}
										>
											Retirer
										</Button>
									) : null}
								</div>
							);
						})
					)}
					{canForget && active.length > 0 ? (
						<div className="space-y-2 border-t pt-3">
							<p className="text-muted-foreground">
								Retirer un domaine supprime son modèle, ses brouillons et son
								Gold. Les sources restent.
							</p>
							<Button
								variant="destructive"
								disabled={forget.isPending || reset.isPending}
								onClick={confirmReset}
							>
								Tout retirer
							</Button>
						</div>
					) : null}
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle>Candidats Discovery</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 text-sm">
					{candidates.length === 0 ? (
						<p className="text-muted-foreground">
							Proposez d’abord les domaines depuis le catalogue source.
						</p>
					) : (
						candidates.map((candidate) => {
							const alreadyRetained = retainedCandidate(candidate);
							const others = candidates.filter(
								(item) => item.id !== candidate.id,
							);
							return (
								<div
									key={candidate.id}
									className="space-y-2 rounded-lg border p-3"
								>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div>
											<p className="font-medium">
												{candidate.name || domainTitle(candidate.id, "fr")} ·{" "}
												{candidateRoleLabel(candidate.role)}
											</p>
											<p className="text-muted-foreground">
												{(candidate.streams ?? []).join(", ") || "aucun stream"}
												{(candidate.reference_streams ?? []).length > 0
													? ` · références : ${(candidate.reference_streams ?? []).join(", ")}`
													: ""}
											</p>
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
											{(candidate.proposed_split ?? []).length > 0 ? (
												<p className="text-muted-foreground">
													Scission proposée :{" "}
													{(candidate.proposed_split ?? []).join(", ")}
												</p>
											) : null}
										</div>
										{alreadyRetained ? (
											<Button
												variant="outline"
												onClick={() => {
													const domain = compileDomainId(candidate);
													setDomain(domain);
													onRetained?.(domain);
												}}
											>
												Déjà retenu · ouvrir
											</Button>
										) : (
											<Button
												disabled={retain.isPending}
												onClick={() =>
													retain.mutate({ candidateId: candidate.id })
												}
											>
												Retenir ce domaine
											</Button>
										)}
									</div>
									{alreadyRetained ? null : (
										<div className="flex flex-wrap items-end gap-2">
											<Input
												aria-label={`Renommer ${candidate.id}`}
												placeholder="Nom métier"
												defaultValue={candidate.name ?? ""}
												onBlur={(event) => {
													const name = event.target.value.trim();
													if (!name || name === candidate.name) return;
													reshape.mutate({
														action: "rename",
														candidateId: candidate.id,
														name,
													});
												}}
											/>
											<Button
												variant="outline"
												disabled={reshape.isPending}
												onClick={(event) => {
													const input = event.currentTarget
														.previousElementSibling as HTMLInputElement | null;
													const name = input?.value.trim() ?? "";
													if (!name || name === candidate.name) return;
													reshape.mutate({
														action: "rename",
														candidateId: candidate.id,
														name,
													});
												}}
											>
												Renommer
											</Button>
											<CandidateReshape
												key={`${candidate.id}:${(candidate.streams ?? []).join(",")}:${others.map((item) => item.id).join(",")}`}
												candidate={candidate}
												others={others}
												disabled={reshape.isPending}
												onSplit={(streams, name) =>
													reshape.mutate({
														action: "split",
														candidateId: candidate.id,
														streams,
														name,
													})
												}
												onMerge={(targetId) =>
													reshape.mutate({
														action: "merge",
														candidateId: candidate.id,
														targetId,
													})
												}
												onMove={(stream, targetId) =>
													reshape.mutate({
														action: "move",
														candidateId: candidate.id,
														targetId,
														stream,
													})
												}
											/>
										</div>
									)}
								</div>
							);
						})
					)}
				</CardContent>
			</Card>
		</div>
	);
}
