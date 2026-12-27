import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	window: string;
	title: string;
	signed: string;
	stripe: string;
	gap: string;
	cfo: string;
	explain: string;
	bridge: string;
}> = {
	en: {
		window: "Reconcile · March 2025",
		title: "Why this differs from Stripe · March 2025",
		signed: "Signed app MRR",
		stripe: "Stripe MRR",
		gap: "Gap, explained",
		cfo: "CFO sheet, different signed choices",
		explain:
			"Stripe keeps today’s seats, has no pause, and misses accounts that live only in the product database. The gap is named, not smoothed over.",
		bridge: "Stripe + named gap = signed MRR",
	},
	fr: {
		window: "Rapprochement · mars 2025",
		title: "Pourquoi cela diffère de Stripe · mars 2025",
		signed: "MRR applicatif signé",
		stripe: "MRR Stripe",
		gap: "Écart, expliqué",
		cfo: "Tableur DAF, autres choix signés",
		explain:
			"Stripe garde les sièges d’aujourd’hui, n’a pas de pause, et manque des comptes qui n’existent que dans la base produit. L’écart est nommé, pas lissé.",
		bridge: "Stripe + écart nommé = MRR signé",
	},
};

export function ReconcileGap({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.window} />
				<div className="p-5 sm:p-6">
					<p className="font-mono text-xs tracking-[0.12em] text-marketing-fg-subtle uppercase">
						{copy.title}
					</p>
					<ol className="mt-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-stretch">
						<BridgeCell label={copy.stripe} value={RECETTE.stripeMrr} />
						<BridgeOp>+</BridgeOp>
						<BridgeCell label={copy.gap} value={RECETTE.gap} />
						<BridgeOp>=</BridgeOp>
						<BridgeCell
							label={copy.signed}
							value={RECETTE.signedMrr}
							emphasize
						/>
					</ol>
					<p className="mt-3 font-mono text-[11px] tracking-[0.08em] text-marketing-fg-subtle uppercase">
						{copy.bridge}
					</p>
					<dl className="mt-5 space-y-3">
						<GapRow label={copy.signed} value={RECETTE.signedMrr} emphasize />
						<GapRow label={copy.stripe} value={RECETTE.stripeMrr} />
						<GapRow label={copy.gap} value={RECETTE.gap} />
						<GapRow label={copy.cfo} value={RECETTE.cfoSheet} />
					</dl>
					<p className="mt-5 text-sm leading-6 text-marketing-fg-muted">
						{copy.explain}
					</p>
				</div>
			</div>
		</Figure>
	);
}

function BridgeCell({
	label,
	value,
	emphasize = false,
}: {
	label: string;
	value: string;
	emphasize?: boolean;
}) {
	return (
		<li className="border border-marketing-border p-3">
			<p className="font-mono text-[10px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{label}
			</p>
			<p
				className={
					emphasize
						? "metric-figure mt-2 font-display text-xl whitespace-nowrap text-marketing-fg"
						: "metric-figure mt-2 font-display text-xl whitespace-nowrap text-marketing-fg-muted"
				}
			>
				{value}
			</p>
			{emphasize ? (
				<span className="marketing-flare mt-3 block h-1 w-full" />
			) : null}
		</li>
	);
}

function BridgeOp({ children }: { children: string }) {
	return (
		<li
			aria-hidden
			className="hidden items-center justify-center font-mono text-marketing-fg-subtle sm:flex"
		>
			{children}
		</li>
	);
}

function GapRow({
	label,
	value,
	emphasize = false,
}: {
	label: string;
	value: string;
	emphasize?: boolean;
}) {
	return (
		<div className="flex items-baseline justify-between gap-4 border-b border-marketing-border pb-3">
			<dt className="text-sm text-marketing-fg-muted">{label}</dt>
			<dd
				className={
					emphasize
						? "metric-figure font-display text-2xl text-marketing-fg"
						: "metric-figure text-lg text-marketing-fg"
				}
			>
				{value}
			</dd>
		</div>
	);
}
