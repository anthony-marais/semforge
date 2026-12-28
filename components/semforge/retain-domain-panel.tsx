"use client";

import NiceModal from "@ebay/nice-modal-react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useActiveDomain, useSetActiveDomain } from "@/hooks/use-active-domain";
import {
	usePathname,
	useRouter,
	useSearchParams,
} from "@/hooks/use-app-navigation";
import { domainTitle } from "@/lib/semforge/domain";
import { trpc } from "@/trpc/client";

type DomainCandidate = {
	id: string;
	streams?: string[];
	concepts?: Array<{ name?: string; id: string }>;
};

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
							const alreadyRetained = retained.has(candidate.id);
							return (
								<div
									key={candidate.id}
									className="flex flex-wrap items-center justify-between gap-2"
								>
									<div>
										<p className="font-medium">
											{domainTitle(candidate.id, "fr")}
										</p>
										<p className="text-muted-foreground">
											{(candidate.streams ?? []).join(", ") || "aucun stream"}
										</p>
									</div>
									{alreadyRetained ? (
										<Button
											variant="outline"
											onClick={() => {
												setDomain(candidate.id);
												onRetained?.(candidate.id);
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
							);
						})
					)}
				</CardContent>
			</Card>
		</div>
	);
}
