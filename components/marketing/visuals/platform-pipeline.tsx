import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	window: string;
	steps: ReadonlyArray<{
		title: string;
		body: string;
		visual:
			| "sources"
			| "ontology"
			| "activation"
			| "medallion"
			| "ossie"
			| "reads";
	}>;
	sources: readonly string[];
	claims: ReadonlyArray<readonly [string, string]>;
	packs: ReadonlyArray<readonly [string, string]>;
	layers: readonly string[];
	ossie: readonly string[];
	reads: readonly string[];
}> = {
	en: {
		window:
			"Sources → ontology → activation → medallion → signed Ossie → reads",
		steps: [
			{
				title: "Sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV, or documents. Secrets stay in the data plane.",
				visual: "sources",
			},
			{
				title: "Ontology",
				body: "Right after Bronze: domain concepts, then mapping of streams. Candidate packs. Nothing is activated on its own.",
				visual: "ontology",
			},
			{
				title: "Activation",
				body: "A person chooses a pack. saas_revenue is the proof pack. ops_health is a second published pack.",
				visual: "activation",
			},
			{
				title: "Medallion",
				body: "dbt is the only calculator: Bronze, Silver, then Gold. A failed test blocks.",
				visual: "medallion",
			},
			{
				title: "Signed Ossie",
				body: "Datasets, metrics, dimensions. Signing publishes the draft.",
				visual: "ossie",
			},
			{
				title: "Reads",
				body: "Dashboard, PDF, Power BI, assistant. RAG stays on documents.",
				visual: "reads",
			},
		],
		sources: ["Postgres", "MySQL", "Stripe", "HubSpot", "CSV", "Documents"],
		claims: [
			["subscription_month", "verified"],
			["account ↔ customer", "verified"],
			["ops events", "draft"],
		],
		packs: [
			["saas_revenue", "proof pack"],
			["ops_health", "second pack"],
		],
		layers: ["Bronze", "Silver", "Gold"],
		ossie: ["fact_mrr_month", "mrr", "arr", "paying_accounts"],
		reads: ["Dashboard", "PDF", "Power BI", "Assistant"],
	},
	fr: {
		window:
			"Sources → ontologie → activation → médaillon → Ossie signé → lectures",
		steps: [
			{
				title: "Sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV ou documents. Les secrets restent dans le data plane.",
				visual: "sources",
			},
			{
				title: "Ontologie",
				body: "Juste après Bronze : concepts du domaine, puis mapping des streams. Packs candidats. Rien n’est activé seul.",
				visual: "ontology",
			},
			{
				title: "Activation",
				body: "Une personne choisit un pack. saas_revenue est le pack de preuve. ops_health est un second pack publié.",
				visual: "activation",
			},
			{
				title: "Médaillon",
				body: "dbt est le seul calculateur : Bronze, Silver, puis Gold. Un test en échec bloque.",
				visual: "medallion",
			},
			{
				title: "Ossie signé",
				body: "Datasets, métriques, dimensions. Signer publie le brouillon.",
				visual: "ossie",
			},
			{
				title: "Lectures",
				body: "Tableau de bord, PDF, Power BI, assistant. Le RAG reste sur les documents.",
				visual: "reads",
			},
		],
		sources: ["Postgres", "MySQL", "Stripe", "HubSpot", "CSV", "Documents"],
		claims: [
			["subscription_month", "vérifié"],
			["compte ↔ client", "vérifié"],
			["événements ops", "brouillon"],
		],
		packs: [
			["saas_revenue", "pack de preuve"],
			["ops_health", "second pack publié"],
		],
		layers: ["Bronze", "Silver", "Gold"],
		ossie: ["fact_mrr_month", "mrr", "arr", "paying_accounts"],
		reads: ["Tableau de bord", "PDF", "Power BI", "Assistant"],
	},
};

export function PlatformPipeline({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg">
				<WindowChrome title={copy.window} />
				<ol className="grid sm:grid-cols-2 lg:grid-cols-3">
					{copy.steps.map((step, index) => (
						<li
							key={step.title}
							className="border-b border-marketing-border p-5 last:border-b-0 sm:odd:border-r lg:border-r lg:[&:nth-child(3n)]:border-r-0 lg:[&:nth-child(n+4)]:border-b-0"
						>
							<p className="font-mono text-xs text-marketing-signal">
								{String(index + 1).padStart(2, "0")}
							</p>
							<p className="mt-3 font-display text-xl text-marketing-fg">
								{step.title}
							</p>
							<div className="mt-4 min-h-28 border border-marketing-border p-3">
								<StepVisual copy={copy} visual={step.visual} />
							</div>
							<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
								{step.body}
							</p>
						</li>
					))}
				</ol>
			</div>
		</Figure>
	);
}

function StepVisual({
	copy,
	visual,
}: {
	copy: (typeof COPY)[MarketingLocale];
	visual: (typeof COPY)[MarketingLocale]["steps"][number]["visual"];
}) {
	if (visual === "sources") {
		return (
			<ul className="grid grid-cols-2 gap-1.5">
				{copy.sources.map((name) => (
					<li
						key={name}
						className="border border-marketing-border px-2 py-1 font-mono text-[11px] text-marketing-fg"
					>
						{name}
					</li>
				))}
			</ul>
		);
	}

	if (visual === "ontology") {
		return (
			<ul className="space-y-1.5">
				{copy.claims.map(([claim, status]) => (
					<li
						key={claim}
						className="flex items-baseline justify-between gap-2 text-xs"
					>
						<span className="font-mono text-marketing-fg">{claim}</span>
						<span className="text-marketing-fg-muted">{status}</span>
					</li>
				))}
			</ul>
		);
	}

	if (visual === "activation") {
		return (
			<ul className="space-y-1.5">
				{copy.packs.map(([pack, role]) => (
					<li
						key={pack}
						className="flex items-baseline justify-between gap-2 border border-marketing-border px-2 py-1.5 text-xs"
					>
						<span className="font-mono text-marketing-signal">{pack}</span>
						<span className="text-marketing-fg-muted">{role}</span>
					</li>
				))}
			</ul>
		);
	}

	if (visual === "medallion") {
		return (
			<ol className="flex items-center gap-1">
				{copy.layers.map((layer, index) => (
					<li key={layer} className="flex min-w-0 flex-1 items-center gap-1">
						<span className="w-full border border-marketing-border px-1.5 py-2 text-center font-mono text-[11px] text-marketing-fg">
							{layer}
						</span>
						{index < copy.layers.length - 1 ? (
							<span aria-hidden className="text-marketing-fg-subtle">
								→
							</span>
						) : null}
					</li>
				))}
			</ol>
		);
	}

	if (visual === "ossie") {
		return (
			<div>
				<p className="font-mono text-[11px] text-marketing-signal">
					{RECETTE.citation}
				</p>
				<ul className="mt-2 flex flex-wrap gap-1.5">
					{copy.ossie.map((item) => (
						<li
							key={item}
							className="border border-marketing-border px-2 py-1 font-mono text-[11px] text-marketing-fg"
						>
							{item}
						</li>
					))}
				</ul>
			</div>
		);
	}

	return (
		<div>
			<p className="metric-figure font-display text-xl text-marketing-fg">
				{RECETTE.signedMrr}
			</p>
			<ul className="mt-2 grid grid-cols-2 gap-1.5">
				{copy.reads.map((item) => (
					<li
						key={item}
						className="border border-marketing-border px-2 py-1 text-[11px] text-marketing-fg-muted"
					>
						{item}
					</li>
				))}
			</ul>
		</div>
	);
}
