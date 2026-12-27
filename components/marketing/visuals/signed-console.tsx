import { WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE } from "@/lib/marketing/recette-figures";
import { cn } from "@/lib/utils";

const COPY: Localized<{
	window: string;
	signed: string;
	mrr: string;
	arr: string;
	paying: string;
	cite: string;
	series: string;
	ossie: string;
	sources: string;
	stripe: string;
	cfo: string;
	signedSource: string;
	objects: readonly string[];
}> = {
	en: {
		window: "Revenue · signed Ossie",
		signed: "Signed",
		mrr: "MRR · March 2025",
		arr: "ARR",
		paying: "Paying accounts",
		cite: "mrr@1 · freshness 2 h · quality pass",
		series: "Signed monthly series",
		ossie: "Signed Ossie · query_metric",
		sources: "Before signature, three tools already disagree",
		stripe: "Stripe",
		cfo: "CFO sheet",
		signedSource: "Signed MRR",
		objects: ["fact_mrr_month", "mrr", "arr", "paying_accounts"],
	},
	fr: {
		window: "Revenus · Ossie signé",
		signed: "Signé",
		mrr: "MRR · mars 2025",
		arr: "ARR",
		paying: "Comptes payants",
		cite: "mrr@1 · fraîcheur 2 h · qualité ok",
		series: "Série mensuelle signée",
		ossie: "Ossie signé · query_metric",
		sources: "Avant signature, trois outils divergent déjà",
		stripe: "Stripe",
		cfo: "Tableur DAF",
		signedSource: "MRR signé",
		objects: ["fact_mrr_month", "mrr", "arr", "paying_accounts"],
	},
};

const MAX_MRR = Math.max(...RECETTE.series);

export function SignedConsole({
	locale = "en",
	compact = false,
}: {
	locale?: MarketingLocale;
	compact?: boolean;
}) {
	const copy = COPY[locale];

	return (
		<div className="bg-marketing-bg text-left">
			<WindowChrome
				title={copy.window}
				trailing={
					<span className="font-mono text-[10px] tracking-[0.12em] text-marketing-signal uppercase">
						{copy.signed}
					</span>
				}
			/>
			<div className={cn("space-y-5 p-4 sm:p-5", compact && "space-y-4")}>
				<div className="space-y-3">
					<MetricTile label={copy.mrr} value={RECETTE.signedMrr} emphasize />
					<div className="grid grid-cols-2 gap-3">
						<MetricTile label={copy.arr} value={RECETTE.arr} />
						<MetricTile label={copy.paying} value={RECETTE.paying} />
					</div>
				</div>
				<p className="font-mono text-xs text-marketing-signal">{copy.cite}</p>
				<div>
					<p className="mb-2 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
						{copy.series}
					</p>
					<div
						className="flex h-16 items-end gap-px"
						role="img"
						aria-label={copy.series}
					>
						{RECETTE.series.map((value, index) => {
							const height = Math.max(8, (value / MAX_MRR) * 100);
							const isSigned = index === RECETTE.signedIndex;
							return (
								<span
									key={`${value}-${index}`}
									className={cn(
										"min-w-0 flex-1",
										isSigned ? "marketing-flare" : "bg-marketing-fg/20",
									)}
									style={{ height: `${height}%` }}
								/>
							);
						})}
					</div>
				</div>
				<div>
					<p className="mb-2 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
						{copy.ossie}
					</p>
					<ul className="flex flex-wrap gap-1.5">
						{copy.objects.map((item) => (
							<li
								key={item}
								className="border border-marketing-border px-2 py-1 font-mono text-[11px] text-marketing-fg"
							>
								{item}
							</li>
						))}
					</ul>
				</div>
				{compact ? null : (
					<div className="border-t border-marketing-border pt-4">
						<p className="text-xs text-marketing-fg-muted">{copy.sources}</p>
						<dl className="mt-3 grid gap-2 sm:grid-cols-3">
							<SourceRow label={copy.stripe} value={RECETTE.stripeMrr} />
							<SourceRow label={copy.cfo} value={RECETTE.cfoSheet} />
							<SourceRow
								label={copy.signedSource}
								value={RECETTE.signedMrr}
								signed
							/>
						</dl>
					</div>
				)}
			</div>
		</div>
	);
}

function MetricTile({
	label,
	value,
	emphasize = false,
}: {
	label: string;
	value: string;
	emphasize?: boolean;
}) {
	return (
		<div className="border border-marketing-border p-3">
			<p className="font-mono text-[10px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{label}
			</p>
			<p
				className={cn(
					"metric-figure mt-2 font-display whitespace-nowrap text-marketing-fg",
					emphasize ? "text-3xl sm:text-4xl" : "text-xl",
				)}
			>
				{value}
			</p>
		</div>
	);
}

function SourceRow({
	label,
	value,
	signed = false,
}: {
	label: string;
	value: string;
	signed?: boolean;
}) {
	return (
		<div className="flex items-baseline justify-between gap-2 sm:block">
			<dt className="font-mono text-[10px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{label}
			</dt>
			<dd
				className={cn(
					"metric-figure text-sm whitespace-nowrap",
					signed ? "text-marketing-fg" : "text-marketing-fg-muted",
				)}
			>
				{value}
			</dd>
		</div>
	);
}
