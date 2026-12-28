"use client";

import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import Link from "@/components/routing/link";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { metricTitle } from "@/lib/semforge/metric-title";
import {
	formatParisDate,
	SERIES_TO,
	seriesMonths,
} from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type Report = {
	visuals: Array<{
		id: string;
		result: {
			rows: Array<{ period?: string; value: string; plan?: string }>;
			citation: { version: string; data_as_of?: string; quality?: string };
			unit: string;
		};
	}>;
};

type MetricResult = {
	rows: Array<{ period?: string; value: string; plan?: string }>;
};

const MONTHS = seriesMonths();

const VISUAL_LABELS: Record<string, string> = {
	mrr: "MRR",
	arr: "ARR",
	paying_accounts: "Comptes payants",
	event_count: "Nombre d’événements",
};

function visualLabel(id: string): string {
	return VISUAL_LABELS[id] ?? metricTitle(id);
}

function explainStep(step: string): string {
	if (step.startsWith("read ")) return `lire ${step.slice(5)}`;
	if (step === "cite signed version") return "citer la version signée";
	return step;
}

function ReportSection({
	title,
	children,
	defaultOpen = false,
}: {
	title: string;
	children: ReactNode;
	defaultOpen?: boolean;
}) {
	const [open, setOpen] = useState(defaultOpen);
	return (
		<Collapsible open={open} onOpenChange={setOpen}>
			<Card>
				<CardHeader>
					<CollapsibleTrigger className="flex w-full items-center justify-between text-left">
						<CardTitle>{title}</CardTitle>
						<span className="text-xs text-muted-foreground">
							{open ? "Masquer" : "Afficher"}
						</span>
					</CollapsibleTrigger>
				</CardHeader>
				<CollapsibleContent>
					<CardContent className="space-y-2 text-sm">{children}</CardContent>
				</CollapsibleContent>
			</Card>
		</Collapsible>
	);
}

export function ReportsPanel({
	initialFrom,
	initialTo,
	printMode = false,
}: {
	initialFrom?: string;
	initialTo?: string;
	printMode?: boolean;
}) {
	const context = trpc.semforge.context.useQuery();
	const connections = trpc.semforge.connections.useQuery();
	const domain = useActiveDomain();
	const isRevenueDomain = domain === "saas_revenue";
	const reports = trpc.semforge.reports.useQuery(undefined, { retry: false });
	const reportId =
		(
			(reports.data as Array<{ id: string; domain: string }> | undefined) ?? []
		).find((item) => item.domain === domain)?.id ??
		(isRevenueDomain ? "signed_mrr" : `signed_${domain}`);
	const metrics = trpc.semforge.metrics.useQuery(undefined, { retry: false });
	const signedMetricNames = new Set(
		(
			(metrics.data as
				| Array<{ name: string; signed: boolean; domain?: string }>
				| undefined) ?? []
		)
			.filter((item) => item.signed && (!item.domain || item.domain === domain))
			.map((item) => item.name),
	);
	const hasMovements = ["mrr_new", "mrr_expansion", "mrr_churn", "nrr"].every(
		(name) => signedMetricNames.has(name),
	);
	const [from, setFrom] = useState(initialFrom ?? SERIES_TO);
	const [to, setTo] = useState(initialTo ?? initialFrom ?? SERIES_TO);
	const [threshold, setThreshold] = useState("20000");
	const [subscribeEmail, setSubscribeEmail] = useState("");
	const thresholds = trpc.semforge.thresholds.useQuery(undefined, {
		enabled: !printMode,
	});
	const subscriptions = trpc.semforge.reportSubscriptions.useQuery(undefined, {
		enabled: !printMode,
	});
	const createThreshold = trpc.semforge.createThreshold.useMutation({
		onSuccess: () => {
			toast.success("Seuil enregistré.");
			void thresholds.refetch();
		},
		onError: (error) => toast.error(error.message),
	});
	const subscribeReport = trpc.semforge.subscribeReport.useMutation({
		onSuccess: () => {
			toast.success("Abonnement au rapport enregistré.");
			void subscriptions.refetch();
		},
		onError: (error) => toast.error(error.message),
	});
	const [plan, setPlan] = useState("");
	const plans = trpc.semforge.queryMetric.useQuery(
		{
			metric: "mrr",
			domain,
			period: { from, to },
			target: "live",
			group_by: ["plan"],
		},
		{ enabled: isRevenueDomain, retry: false },
	);
	const report = trpc.semforge.report.useQuery({
		reportId,
		domain,
		period: { from, to },
		target: "live",
		plan: plan || undefined,
		group_by: plan ? ["plan"] : undefined,
	});
	const explain = trpc.semforge.explain.useQuery(
		{
			metric: isRevenueDomain
				? "mrr"
				: ([...signedMetricNames][0] ?? "event_count"),
			domain,
			period: { from, to },
			target: "live",
			plan: plan || undefined,
		},
		{ enabled: signedMetricNames.size > 0, retry: false },
	);
	const reconcile = trpc.semforge.reconcile.useQuery(
		{
			metric: "mrr",
			domain,
			period: { from, to },
		},
		{ enabled: isRevenueDomain, retry: false },
	);
	const stripeGap = trpc.semforge.stripeGap.useQuery(
		{
			period: { from, to },
		},
		{ enabled: isRevenueDomain, retry: false },
	);
	const movementNew = trpc.semforge.queryMetric.useQuery(
		{
			metric: "mrr_new",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const movementExpansion = trpc.semforge.queryMetric.useQuery(
		{
			metric: "mrr_expansion",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const movementContraction = trpc.semforge.queryMetric.useQuery(
		{
			metric: "mrr_contraction",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const movementChurn = trpc.semforge.queryMetric.useQuery(
		{
			metric: "mrr_churn",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const movementNrr = trpc.semforge.queryMetric.useQuery(
		{
			metric: "nrr",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const movementGrr = trpc.semforge.queryMetric.useQuery(
		{
			metric: "grr",
			domain,
			period: { from, to: from },
			target: "live",
		},
		{ enabled: hasMovements, retry: false },
	);
	const exportPbip = trpc.semforge.exportPbip.useMutation({
		onSuccess: (payload) => {
			const bytes = Uint8Array.from(atob(payload.zipBase64), (char) =>
				char.charCodeAt(0),
			);
			const blob = new Blob([bytes], { type: "application/zip" });
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `${domain}.pbip.zip`;
			link.click();
			URL.revokeObjectURL(url);
			toast.success("Archive PBIP téléchargée.");
		},
		onError: (error) => toast.error(error.message),
	});
	const data = report.data as Report | undefined;
	const citation = data?.visuals[0]?.result.citation;
	const isTimeless = Boolean(
		data?.visuals.length &&
		data.visuals.every((visual) =>
			visual.result.rows.every((row) => !row.period || row.period === "all"),
		),
	);
	const explainData = explain.data as
		| {
				plan?: string[];
				controls?: {
					status?: Array<{ status_reason: string; n: number }>;
				};
		  }
		| undefined;
	const reconcileData = reconcile.data as
		| { signed_total?: string; delta?: string }
		| undefined;
	const stripeGapData = stripeGap.data as
		| {
				app_total?: string;
				stripe_total?: string;
				gap?: string;
				explained_total?: string;
				causes?: Record<string, string>;
		  }
		| undefined;
	const planOptions = useMemo(() => {
		const rows = (plans.data as MetricResult | undefined)?.rows ?? [];
		return [
			...new Set(rows.map((row) => row.plan).filter(Boolean)),
		] as string[];
	}, [plans.data]);
	const hasStripeConnection = (
		(connections.data as Array<{ connector: string }> | undefined) ?? []
	).some((connection) => connection.connector === "stripe");

	const counted = explainData?.controls?.status?.find(
		(row) => row.status_reason === "counted",
	)?.n;
	const inactive = explainData?.controls?.status?.find(
		(row) => row.status_reason === "inactive",
	)?.n;
	const stripeNeedsLoad =
		hasStripeConnection &&
		(!stripeGapData?.app_total ||
			Number(stripeGapData.stripe_total ?? "0") === 0);

	const isReportReady = !report.isPending;
	const downloadPdf = async () => {
		const response = await fetch(
			`/api/reports/pdf?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
		);
		if (!response.ok) {
			toast.error("L’export PDF a échoué.");
			return;
		}
		const blob = await response.blob();
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `signed-mrr-${from}.pdf`;
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div
			className="space-y-4"
			data-report-ready={isReportReady ? "true" : "false"}
		>
			<div className="hidden print:block">
				<Logo />
			</div>
			{report.isPending ? (
				<div className="grid gap-4 sm:grid-cols-1 md:grid-cols-3">
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
					<Skeleton className="h-32" />
				</div>
			) : report.isError ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>Le rapport signé n’a pas pu être chargé.</p>
						<p className="text-muted-foreground">
							Vérifiez qu’un lot signé est live, puis réessayez ce mois.
						</p>
						<Link href={`/dashboard?domain=${domain}`} className="underline">
							Ouvrir l’accueil
						</Link>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4 sm:grid-cols-1 md:grid-cols-3">
					{data?.visuals.map((visual) => (
						<Card key={visual.id}>
							<CardHeader>
								<CardTitle>{visualLabel(visual.id)}</CardTitle>
							</CardHeader>
							<CardContent className="space-y-2">
								{visual.result.rows.map((row) => (
									<div
										key={`${visual.id}-${row.period ?? "p"}-${row.plan ?? "all"}`}
									>
										<p className="text-xs text-muted-foreground">
											{row.period === "all" || !row.period
												? "lot entier"
												: (row.period ?? `${from} → ${to}`)}
											{row.plan ? ` · ${row.plan}` : ""}
										</p>
										<MetricFigure
											value={row.value}
											citation={visual.result.citation.version}
											unit={visual.result.unit}
										/>
									</div>
								))}
							</CardContent>
						</Card>
					))}
				</div>
			)}
			{printMode ? null : (
				<div className="flex flex-wrap items-end gap-3 print:hidden">
					{isTimeless ? (
						<p className="text-sm text-muted-foreground">
							Ces métriques n’ont pas de mois. Le rapport lit le lot signé
							entier.
						</p>
					) : (
						<>
							<label className="space-y-1 text-sm" htmlFor="report-from">
								<span>De</span>
								<select
									id="report-from"
									className="block rounded-md border border-border bg-background px-2 py-1"
									value={from}
									onChange={(e) => setFrom(e.target.value)}
								>
									{MONTHS.map((month) => (
										<option key={month} value={month}>
											{month}
										</option>
									))}
								</select>
							</label>
							<label className="space-y-1 text-sm" htmlFor="report-to">
								<span>À</span>
								<select
									id="report-to"
									className="block rounded-md border border-border bg-background px-2 py-1"
									value={to}
									onChange={(e) => setTo(e.target.value)}
								>
									{MONTHS.map((month) => (
										<option key={month} value={month}>
											{month}
										</option>
									))}
								</select>
							</label>
						</>
					)}
					{isRevenueDomain ? (
						<label className="space-y-1 text-sm" htmlFor="report-plan">
							<span>Plan</span>
							<select
								id="report-plan"
								className="block rounded-md border border-border bg-background px-2 py-1"
								value={plan}
								onChange={(e) => setPlan(e.target.value)}
							>
								<option value="">Tous les plans</option>
								{planOptions.map((item) => (
									<option key={item} value={item}>
										{item}
									</option>
								))}
							</select>
						</label>
					) : null}
					<Button onClick={() => void downloadPdf()}>Télécharger le PDF</Button>
					{context.data?.canIntegrate ? (
						<Button
							variant="outline"
							onClick={() => exportPbip.mutate({ domain })}
							disabled={exportPbip.isPending}
						>
							Exporter Power BI
						</Button>
					) : null}
				</div>
			)}
			{hasMovements && movementNew.data ? (
				<Card>
					<CardHeader>
						<CardTitle>Mouvements</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-4 md:grid-cols-3">
						{(
							[
								["New MRR", movementNew.data],
								["Expansion", movementExpansion.data],
								["Contraction", movementContraction.data],
								["Churn", movementChurn.data],
								["NRR", movementNrr.data],
								["GRR", movementGrr.data],
							] as const
						).map(([label, result]) => {
							const row = (result as MetricResult | undefined)?.rows[0];
							return (
								<div key={label}>
									<p className="text-xs text-muted-foreground">{label}</p>
									{row ? (
										<MetricFigure
											value={row.value}
											citation={citation?.version ?? ""}
											unit={
												label === "NRR" || label === "GRR" ? undefined : "EUR"
											}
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
			{printMode ? (
				<>
					<p className="text-sm">
						Plan: {explainData?.plan?.join(" → ") ?? "—"}
					</p>
					{(explainData?.controls?.status ?? []).map((row) => (
						<p key={row.status_reason} className="text-sm">
							{row.status_reason}: {row.n}
						</p>
					))}
				</>
			) : (
				<>
					<ReportSection title="Expliquer" defaultOpen>
						{isRevenueDomain ? (
							<p>
								{counted ?? "—"} comptes payants comptés
								{inactive != null ? `, ${inactive} inactifs` : ""}.
							</p>
						) : null}
						<p className="text-muted-foreground">
							Plan : {explainData?.plan?.map(explainStep).join(" → ") ?? "—"}
						</p>
						{(explainData?.controls?.status ?? []).map((row) => (
							<p key={row.status_reason} className="text-muted-foreground">
								{row.status_reason}: {row.n}
							</p>
						))}
					</ReportSection>
					{isRevenueDomain ? (
						<>
							<ReportSection title="Rapprocher">
								{reconcileData?.signed_total ? (
									<MetricFigure
										value={reconcileData.signed_total}
										citation={citation?.version ?? ""}
										unit="EUR"
									/>
								) : (
									<p>Signé —</p>
								)}
								<p>
									Écart{" "}
									{reconcileData?.delta ? (
										<MetricFigure
											className="[&_.metric-figure]:text-base"
											value={reconcileData.delta}
											citation={citation?.version ?? ""}
											unit="EUR"
											hideCitation
										/>
									) : (
										"—"
									)}
								</p>
							</ReportSection>
							<ReportSection
								title="Pourquoi ce chiffre diffère de Stripe"
								defaultOpen
							>
								{stripeGapData?.app_total ? (
									<>
										<p>MRR applicatif signé</p>
										<MetricFigure
											value={stripeGapData.app_total}
											citation={citation?.version ?? ""}
											unit="EUR"
										/>
										<p>Stripe MRR</p>
										<MetricFigure
											value={stripeGapData.stripe_total ?? "0"}
											citation={citation?.version ?? ""}
											unit="EUR"
										/>
										<p>Écart</p>
										<MetricFigure
											value={stripeGapData.gap ?? "0"}
											citation={citation?.version ?? ""}
											unit="EUR"
										/>
										{Object.entries(stripeGapData.causes ?? {}).map(
											([cause, value]) => (
												<p key={cause}>
													{cause}:{" "}
													<MetricFigure
														className="inline [&_.metric-figure]:text-base"
														value={value}
														citation={citation?.version ?? ""}
														unit="EUR"
														hideCitation
													/>
												</p>
											),
										)}
										{stripeNeedsLoad ? (
											<div className="space-y-2">
												<p className="text-muted-foreground">
													Les streams Stripe ne sont pas encore chargés.
												</p>
												{context.data?.canIntegrate ? (
													<Link
														href={`/dashboard/setup?step=sources&domain=${domain}`}
														className="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-sm text-primary-foreground"
													>
														Charger les streams Stripe
													</Link>
												) : (
													<p className="text-muted-foreground">
														Demandez à un intégrateur de charger les streams
														Stripe.
													</p>
												)}
											</div>
										) : null}
									</>
								) : (
									<div className="space-y-2">
										<p className="text-muted-foreground">
											{hasStripeConnection
												? "Les streams Stripe ne sont pas encore chargés."
												: "Connectez Stripe et chargez subscription_month pour expliquer l’écart."}
										</p>
										{hasStripeConnection && context.data?.canIntegrate ? (
											<Link
												href={`/dashboard/setup?step=sources&domain=${domain}`}
												className="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-sm text-primary-foreground"
											>
												Charger les streams Stripe
											</Link>
										) : null}
									</div>
								)}
							</ReportSection>
						</>
					) : null}
				</>
			)}
			<p className="text-xs text-muted-foreground">
				Citation {citation?.version ?? "—"} · au{" "}
				{formatParisDate(citation?.data_as_of)} · qualité{" "}
				{citation?.quality ?? "—"}
			</p>
			{printMode ? null : (
				<>
					{context.data?.canSign ? (
						<div className="print:hidden">
							<ReportSection title="Seuils">
								<div className="flex flex-wrap items-end gap-2">
									<label
										className="space-y-1 text-sm"
										htmlFor="threshold-value"
									>
										<span>Seuil MRR pour {from}</span>
										<input
											id="threshold-value"
											className="block rounded-md border border-border bg-background px-2 py-1"
											value={threshold}
											onChange={(event) => setThreshold(event.target.value)}
										/>
									</label>
									<Button
										onClick={() =>
											createThreshold.mutate({
												metric: "mrr",
												period: from,
												operator: "lte",
												threshold,
											})
										}
										disabled={createThreshold.isPending}
									>
										Enregistrer le seuil
									</Button>
								</div>
								{(thresholds.data ?? []).map((rule) => (
									<p key={rule.id} className="text-sm">
										{rule.metric} {rule.period} {rule.operator}{" "}
										{String(rule.threshold)}
									</p>
								))}
							</ReportSection>
						</div>
					) : null}
					<div className="print:hidden">
						<ReportSection title="Abonnement au rapport">
							<div className="flex flex-wrap items-end gap-2">
								<label className="space-y-1 text-sm" htmlFor="subscribe-email">
									<span>Email</span>
									<input
										id="subscribe-email"
										className="block rounded-md border border-border bg-background px-2 py-1"
										value={subscribeEmail}
										onChange={(event) => setSubscribeEmail(event.target.value)}
									/>
								</label>
								<Button
									onClick={() =>
										subscribeReport.mutate({ email: subscribeEmail })
									}
									disabled={subscribeReport.isPending}
								>
									S’abonner
								</Button>
							</div>
							{(subscriptions.data ?? []).map((item) => (
								<p key={item.id} className="text-sm">
									{item.email}
								</p>
							))}
						</ReportSection>
					</div>
				</>
			)}
		</div>
	);
}
