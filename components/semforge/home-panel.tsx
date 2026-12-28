"use client";

import { useState } from "react";
import { Line, LineChart, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { OrganizationsGrid } from "@/components/organization/organizations-grid";
import Link from "@/components/routing/link";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	type ChartConfig,
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
} from "@/components/ui/chart";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { useSession } from "@/hooks/use-session";
import { domainTitle } from "@/lib/semforge/domain";
import { formatMetricFigure } from "@/lib/semforge/format-metric";
import { metricTitle } from "@/lib/semforge/metric-title";
import {
	formatParisDate,
	periodLabel,
	SERIES_FROM,
	SERIES_TO,
	textValue,
	truncateHash,
} from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type MetricResult = {
	rows: Array<{ period?: string; value: string }>;
	citation: { version: string; data_as_of?: string; quality?: string };
};

type MetricCatalog = Array<{
	name: string;
	signed: boolean;
	domain?: string;
	label?: string;
	unit?: string;
}>;

type DefinitionPayload = {
	signed?: {
		version: number;
		pack_version?: string;
		content_hash: string;
		parameters?: Record<string, unknown>;
	} | null;
};

const chartConfig = {
	mrr: { label: "MRR", color: "var(--chart-1)" },
} satisfies ChartConfig;

const MOVEMENT_METRICS = [
	["mrr_new", "Nouveau MRR"],
	["mrr_expansion", "Expansion"],
	["mrr_churn", "Churn"],
	["nrr", "NRR"],
] as const;

function monthDelta(current?: string, previous?: string): string | null {
	if (current == null || previous == null) return null;
	const delta = Number(current) - Number(previous);
	if (!Number.isFinite(delta)) return null;
	const sign = delta > 0 ? "+" : "";
	return `${sign}${formatMetricFigure(String(delta), "EUR")}`;
}

export function HomePanel() {
	const { session } = useSession();
	const router = useProgressRouter();
	const hasOrg = Boolean(session?.activeOrganizationId);
	const context = trpc.semforge.context.useQuery(undefined, {
		enabled: hasOrg,
	});
	const domain = useActiveDomain();
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ enabled: hasOrg, retry: false },
	);
	const metrics = trpc.semforge.metrics.useQuery(undefined, {
		enabled: hasOrg,
		retry: false,
	});
	const openTenant = trpc.semforge.openTenant.useMutation();
	const tenantActive = context.data?.tenantStatus === "active";
	const period = { from: SERIES_FROM, to: SERIES_TO };
	const catalog = (metrics.data as MetricCatalog | undefined) ?? [];
	const signedMetricNames = new Set(
		catalog
			.filter((item) => item.signed && (!item.domain || item.domain === domain))
			.map((item) => item.name),
	);
	const isRevenueDomain = domain === "saas_revenue";
	const headlineMetric = isRevenueDomain
		? "mrr"
		: ([...signedMetricNames][0] ?? "event_count");
	const mrr = trpc.semforge.queryMetric.useQuery(
		{ metric: "mrr", domain, period, target: "live" },
		{
			enabled: hasOrg && tenantActive && signedMetricNames.has("mrr"),
			retry: false,
		},
	);
	const arr = trpc.semforge.queryMetric.useQuery(
		{ metric: "arr", domain, period, target: "live" },
		{
			enabled: hasOrg && tenantActive && signedMetricNames.has("arr"),
			retry: false,
		},
	);
	const paying = trpc.semforge.queryMetric.useQuery(
		{ metric: "paying_accounts", domain, period, target: "live" },
		{
			enabled:
				hasOrg && tenantActive && signedMetricNames.has("paying_accounts"),
			retry: false,
		},
	);
	const headline = trpc.semforge.queryMetric.useQuery(
		{ metric: headlineMetric, domain, period, target: "live" },
		{
			enabled:
				hasOrg &&
				tenantActive &&
				!isRevenueDomain &&
				signedMetricNames.has(headlineMetric),
			retry: false,
		},
	);
	const hasMovements = MOVEMENT_METRICS.every(([name]) =>
		signedMetricNames.has(name),
	);
	const lastPeriodGuess =
		(mrr.data as MetricResult | undefined)?.rows?.at(-1)?.period ??
		(headline.data as MetricResult | undefined)?.rows?.at(-1)?.period ??
		SERIES_TO;
	const movementPeriod = { from: lastPeriodGuess, to: lastPeriodGuess };
	const movementNew = trpc.semforge.queryMetric.useQuery(
		{ metric: "mrr_new", domain, period: movementPeriod, target: "live" },
		{ enabled: hasOrg && tenantActive && hasMovements, retry: false },
	);
	const movementExpansion = trpc.semforge.queryMetric.useQuery(
		{ metric: "mrr_expansion", domain, period: movementPeriod, target: "live" },
		{ enabled: hasOrg && tenantActive && hasMovements, retry: false },
	);
	const movementChurn = trpc.semforge.queryMetric.useQuery(
		{ metric: "mrr_churn", domain, period: movementPeriod, target: "live" },
		{ enabled: hasOrg && tenantActive && hasMovements, retry: false },
	);
	const movementNrr = trpc.semforge.queryMetric.useQuery(
		{ metric: "nrr", domain, period: movementPeriod, target: "live" },
		{ enabled: hasOrg && tenantActive && hasMovements, retry: false },
	);
	const [showTable, setShowTable] = useState(false);

	if (!hasOrg) {
		return <OrganizationsGrid />;
	}

	if (context.isPending) {
		return (
			<div className="space-y-6">
				<Skeleton className="h-5 w-64" />
				<div className="grid gap-4 md:grid-cols-3">
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
				</div>
				<Skeleton className="h-64" />
			</div>
		);
	}

	if (context.isError) {
		return (
			<Card>
				<CardContent className="space-y-2 pt-6 text-sm">
					<p>L’espace n’a pas pu être chargé.</p>
					<p className="text-muted-foreground">
						Réessayez depuis cette page, ou ouvrez Organisation si le tenant
						manque.
					</p>
				</CardContent>
			</Card>
		);
	}

	const mrrData = mrr.data as MetricResult | undefined;
	const arrData = arr.data as MetricResult | undefined;
	const payingData = paying.data as MetricResult | undefined;
	const headlineData = (isRevenueDomain ? mrrData : headline.data) as
		| MetricResult
		| undefined;
	const last = headlineData?.rows?.at(-1);
	const previous = headlineData?.rows?.at(-2);
	const lastArr = arrData?.rows?.at(-1);
	const lastPaying = payingData?.rows?.at(-1);
	const isPendingTenant = context.data?.tenantStatus !== "active";
	const metricsPending =
		tenantActive &&
		(isRevenueDomain
			? mrr.isLoading || arr.isLoading || paying.isLoading
			: headline.isLoading);
	const metricsFailed =
		tenantActive &&
		(isRevenueDomain ? mrr.isError || arr.isError : headline.isError);
	const chartRows =
		headlineData?.rows?.map((row) => ({
			period: row.period ?? "",
			mrr: Number(row.value),
		})) ?? [];
	const signed = (definition.data as DefinitionPayload | undefined)?.signed;
	const lastPeriod = last?.period ?? SERIES_TO;
	const variation = monthDelta(last?.value, previous?.value);

	const copyHash = async (value?: string) => {
		if (!value) return;
		await navigator.clipboard.writeText(value);
		toast.success("Empreinte copiée.");
	};

	const openMonth = (month?: string) => {
		if (!month) return;
		router.push(
			`/dashboard/reports?from=${month}&to=${month}&domain=${domain}`,
		);
	};

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center gap-3">
				<p className="text-sm text-muted-foreground">
					Organisation · {context.data?.organizationName ?? "Organisation"}
				</p>
				{context.data?.canSign && isPendingTenant ? (
					<Button
						onClick={() => openTenant.mutate()}
						disabled={openTenant.isPending}
					>
						Ouvrir l’espace
					</Button>
				) : null}
			</div>
			{isPendingTenant ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm text-muted-foreground">
						<p>
							L’espace est en attente. Ouvrez-le, connectez les sources, puis
							signez un brouillon avant d’afficher les chiffres signés.
						</p>
						{context.data?.canIntegrate ? (
							<Link href="/dashboard/setup?step=sources" className="underline">
								Ouvrir le parcours
							</Link>
						) : (
							<p>Une définition signée apparaîtra ici après publication.</p>
						)}
					</CardContent>
				</Card>
			) : null}
			{metricsPending ? (
				<div className="grid gap-4 md:grid-cols-3">
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
				</div>
			) : null}
			{metricsFailed ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>Les chiffres signés n’ont pas pu être chargés.</p>
						<p className="text-muted-foreground">
							Le plan de données est peut-être indisponible. Ouvrez Activité
							pour vérifier la fraîcheur, puis réessayez.
						</p>
						{context.data?.canIntegrate ? (
							<Link href="/dashboard/activity" className="underline">
								Ouvrir Activité
							</Link>
						) : null}
					</CardContent>
				</Card>
			) : null}
			{last && !metricsPending && isRevenueDomain ? (
				<div className="grid gap-4 sm:grid-cols-1 md:grid-cols-3">
					<Card>
						<CardHeader>
							<CardTitle>MRR · {last.period ?? "latest"}</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2">
							<MetricFigure
								value={last.value}
								citation={mrrData?.citation.version ?? ""}
								unit="EUR"
							/>
							{variation && previous?.period ? (
								<p className="text-xs text-muted-foreground">
									{variation} vs {previous.period}
								</p>
							) : null}
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle>
								ARR · {lastArr?.period ?? last.period ?? "latest"}
							</CardTitle>
						</CardHeader>
						<CardContent>
							{lastArr ? (
								<MetricFigure
									value={lastArr.value}
									citation={arrData?.citation.version ?? ""}
									unit="EUR"
								/>
							) : null}
						</CardContent>
					</Card>
					<Card>
						<CardHeader>
							<CardTitle>
								Comptes payants ·{" "}
								{lastPaying?.period ?? last.period ?? "latest"}
							</CardTitle>
						</CardHeader>
						<CardContent>
							{lastPaying ? (
								<MetricFigure
									value={lastPaying.value}
									citation={payingData?.citation.version ?? ""}
								/>
							) : null}
						</CardContent>
					</Card>
				</div>
			) : null}
			{last && !metricsPending && !isRevenueDomain ? (
				<div className="grid gap-4 sm:grid-cols-1 md:grid-cols-3">
					<Card>
						<CardHeader>
							<CardTitle>
								{metricTitle(
									headlineMetric,
									catalog.find((item) => item.name === headlineMetric)?.label,
								)}{" "}
								· {periodLabel(last.period)}
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2">
							<MetricFigure
								value={last.value}
								citation={headlineData?.citation.version ?? ""}
								unit={
									catalog.find((item) => item.name === headlineMetric)?.unit
								}
							/>
							{variation && previous?.period ? (
								<p className="text-xs text-muted-foreground">
									{variation} vs {previous.period}
								</p>
							) : null}
						</CardContent>
					</Card>
				</div>
			) : null}
			{last && !metricsPending ? (
				<div className="flex flex-wrap items-center gap-3">
					<p className="text-xs text-muted-foreground">
						Au {formatParisDate(headlineData?.citation.data_as_of)} · qualité{" "}
						{headlineData?.citation.quality ?? "—"}
					</p>
					<Link
						href={
							lastPeriod === "all"
								? `/dashboard/reports?domain=${domain}`
								: `/dashboard/reports?from=${lastPeriod}&to=${lastPeriod}&domain=${domain}`
						}
						className="text-sm underline"
					>
						{lastPeriod === "all"
							? "Ouvrir le rapport"
							: `Ouvrir le rapport de ${lastPeriod}`}
					</Link>
				</div>
			) : null}
			{hasMovements && last && !metricsPending ? (
				<Card>
					<CardHeader>
						<CardTitle>Mouvements · {lastPeriod}</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
						{(
							[
								["Nouveau MRR", movementNew.data, "EUR"],
								["Expansion", movementExpansion.data, "EUR"],
								["Churn", movementChurn.data, "EUR"],
								["NRR", movementNrr.data, undefined],
							] as const
						).map(([label, result, unit]) => {
							const row = (result as MetricResult | undefined)?.rows[0];
							return (
								<div key={label}>
									<p className="text-xs text-muted-foreground">{label}</p>
									{row ? (
										<MetricFigure
											value={row.value}
											citation={mrrData?.citation.version ?? ""}
											unit={unit}
										/>
									) : (
										<p>—</p>
									)}
								</div>
							);
						})}
					</CardContent>
				</Card>
			) : null}
			{signed ? (
				<Card>
					<CardHeader>
						<CardTitle>Définition signée</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							{domainTitle(domain, "fr")} version {signed.version}
							{signed.pack_version ? ` · modèle ${signed.pack_version}` : ""}
						</p>
						{Object.entries(signed.parameters ?? {}).map(([key, value]) => (
							<p key={key} className="text-muted-foreground">
								{key}: {textValue(value)}
							</p>
						))}
						<div className="flex flex-wrap items-center gap-2">
							<p className="text-muted-foreground" title={signed.content_hash}>
								Empreinte {truncateHash(signed.content_hash, 16)}
							</p>
							<Button
								size="sm"
								variant="outline"
								onClick={() => void copyHash(signed.content_hash)}
							>
								Copier l’empreinte
							</Button>
						</div>
						{context.data?.canIntegrate ? (
							<Link
								href={`/dashboard/setup?step=sign&domain=${domain}`}
								className="underline"
							>
								Revoir la signature
							</Link>
						) : (
							<Link
								href={`/dashboard/setup?domain=${domain}`}
								className="underline"
							>
								Voir la définition signée
							</Link>
						)}
					</CardContent>
				</Card>
			) : null}
			{!isPendingTenant && !metricsPending && !last && !metricsFailed ? (
				<Card>
					<CardContent className="space-y-3 pt-6 text-sm text-muted-foreground">
						{context.data?.canIntegrate ? (
							<>
								<p>Aucun lot signé pour ce domaine.</p>
								<Button
									onClick={() =>
										router.push(
											`/dashboard/setup?step=sources&domain=${domain}`,
										)
									}
								>
									Continuer le parcours
								</Button>
							</>
						) : (
							<p>Aucun lot signé. Une définition signée apparaîtra ici.</p>
						)}
					</CardContent>
				</Card>
			) : null}
			{mrrData?.rows?.length && !metricsPending ? (
				<Card>
					<CardHeader>
						<CardTitle>Série mensuelle signée</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						<ChartContainer
							className="aspect-[3/1] w-full"
							config={chartConfig}
						>
							<LineChart
								data={chartRows}
								onClick={(state) => {
									const label = state?.activeLabel;
									if (typeof label === "string") openMonth(label);
								}}
							>
								<XAxis dataKey="period" tickLine={false} axisLine={false} />
								<YAxis tickLine={false} axisLine={false} width={72} />
								<ChartTooltip content={<ChartTooltipContent />} />
								<Line
									type="monotone"
									dataKey="mrr"
									stroke="var(--color-mrr)"
									dot={false}
									activeDot={{ r: 4 }}
								/>
							</LineChart>
						</ChartContainer>
						<p className="text-xs text-muted-foreground">
							Cliquez un mois pour ouvrir son rapport.
						</p>
						<Collapsible open={showTable} onOpenChange={setShowTable}>
							<CollapsibleTrigger className="text-sm underline">
								{showTable
									? "Masquer le tableau mensuel"
									: "Afficher le tableau mensuel"}
							</CollapsibleTrigger>
							<CollapsibleContent>
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Mois</TableHead>
											<TableHead>MRR</TableHead>
											<TableHead>ARR</TableHead>
											<TableHead>Payants</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{mrrData.rows.map((row, index) => (
											<TableRow key={row.period ?? index}>
												<TableCell>
													{row.period ? (
														<Link
															href={`/dashboard/reports?from=${row.period}&to=${row.period}&domain=${domain}`}
														>
															{row.period}
														</Link>
													) : (
														"—"
													)}
												</TableCell>
												<TableCell>
													<MetricFigure
														className="[&_.metric-figure]:text-base"
														value={row.value}
														citation={mrrData.citation.version}
														unit="EUR"
														hideCitation
													/>
												</TableCell>
												<TableCell>
													{arrData?.rows[index] ? (
														<MetricFigure
															className="[&_.metric-figure]:text-base"
															value={arrData.rows[index].value}
															citation={arrData.citation.version}
															unit="EUR"
															hideCitation
														/>
													) : null}
												</TableCell>
												<TableCell>
													{payingData?.rows[index] ? (
														<MetricFigure
															className="[&_.metric-figure]:text-base"
															value={payingData.rows[index].value}
															citation={payingData.citation.version}
															hideCitation
														/>
													) : null}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</CollapsibleContent>
						</Collapsible>
						<p className="text-xs text-muted-foreground">
							Citation {mrrData.citation.version}
						</p>
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
