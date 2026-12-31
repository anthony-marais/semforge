"use client";

import Link from "@/components/routing/link";
import { Badge } from "@/components/ui/badge";
import {
	useActiveDomain,
	useDomainHref,
	useDomainRows,
	useSetActiveDomain,
	useSyncViewedDomain,
} from "@/hooks/use-active-domain";
import { domainTitle, hrefWithDomain } from "@/lib/semforge/domain";
import { formatParisDate } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type DefinitionRow = {
	signed?: { version: number } | null;
	draft?: { version: number } | null;
};

type HealthRow = {
	status?: string;
	built_at?: string | null;
};

export function DomainContextBar() {
	useSyncViewedDomain();
	const domain = useActiveDomain();
	const rows = useDomainRows();
	const setDomain = useSetActiveDomain();
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const canIntegrate = Boolean(context.data?.canIntegrate);
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ enabled: Boolean(domain), retry: false },
	);
	const health = trpc.semforge.domainHealth.useQuery(
		{ domain },
		{ enabled: canIntegrate, retry: false },
	);
	const setupHref = useDomainHref("/dashboard/setup?step=sources");
	const checkHref = useDomainHref("/dashboard/setup?step=check");
	const signHref = useDomainHref("/dashboard/setup?step=sign");

	const definitionData = definition.data as DefinitionRow | undefined;
	const healthData = health.data as HealthRow | undefined;
	const current = rows.find((row) => row.domain === domain);
	const signedVersion =
		definitionData?.signed?.version ?? current?.signed_version ?? null;
	const hasDraft = definition.isSuccess
		? Boolean(definitionData?.draft)
		: Boolean(current?.draft_batch);
	const isLive = Boolean(signedVersion) && !hasDraft;
	const statusLabel = hasDraft
		? canIntegrate
			? signedVersion
				? `Brouillon ouvert · live v${signedVersion}`
				: "Brouillon ouvert"
			: signedVersion
				? `Live signé v${signedVersion}`
				: "Aucun lot signé"
		: signedVersion
			? `Live signé v${signedVersion}`
			: "Aucun lot signé";
	const freshness = canIntegrate
		? formatParisDate(healthData?.built_at)
		: signedVersion
			? `Signé v${signedVersion}`
			: "—";

	let nextAction = "Aucune, lecture seule";
	let nextHref: string | null = null;
	if (canIntegrate && !signedVersion && !hasDraft) {
		nextAction = "Continuer le parcours";
		nextHref = setupHref;
	} else if (canIntegrate && hasDraft && healthData?.status !== "draft") {
		nextAction = "Construire le brouillon";
		nextHref = hrefWithDomain("/dashboard/build", domain);
	} else if (canIntegrate && hasDraft) {
		nextAction = "Vérifier le brouillon";
		nextHref = checkHref;
	} else if (context.data?.canSign && hasDraft) {
		nextAction = "Signer le brouillon";
		nextHref = signHref;
	}

	const options =
		rows.length > 0
			? rows
					.map((row) => row.domain)
					.filter((item): item is string => Boolean(item))
			: [domain];

	return (
		<div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
			<label className="sr-only" htmlFor="domain-context">
				Domaine
			</label>
			<select
				id="domain-context"
				className="h-8 rounded-md border border-border bg-background px-2 text-xs"
				value={domain}
				onChange={(event) => setDomain(event.target.value)}
			>
				{options.map((item) => (
					<option key={item} value={item}>
						{domainTitle(item, "fr")}
					</option>
				))}
			</select>
			<Badge variant={isLive ? "default" : "secondary"}>{statusLabel}</Badge>
			<span className="text-xs text-muted-foreground">
				Fraîcheur {freshness}
			</span>
			{nextHref ? (
				<Link href={nextHref} className="text-xs underline">
					{nextAction}
				</Link>
			) : null}
			{canIntegrate ? (
				<Link
					href={hrefWithDomain("/dashboard/setup?step=pack", domain)}
					className="text-xs underline"
				>
					Nouveau domaine
				</Link>
			) : null}
		</div>
	);
}
