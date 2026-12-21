import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { recetteCaption } from "@/lib/marketing/recette-figures";

const COPY: Localized<{
	window: string;
	steps: ReadonlyArray<{ title: string; body: string }>;
}> = {
	en: {
		window: "Sources → pack → Bronze → build → Gold → signed reads",
		steps: [
			{
				title: "Sources",
				body: "Postgres, Stripe, HubSpot, or CSV. HubSpot brings CRM companies for identity. Secrets stay in the data plane.",
			},
			{
				title: "Pack",
				body: "saas_revenue is proposed from the streams. Recette live stays 1.0.0. 1.1.0 opens as a draft. A person activates.",
			},
			{
				title: "Bronze",
				body: "Raw Parquet copy. The SaaS never stores a customer row.",
			},
			{
				title: "Build",
				body: "dbt unifies the sources. Staging, intermediate, then Gold. A failed test blocks.",
			},
			{
				title: "Gold + Ossie",
				body: "Star schema and metrics. Signing publishes the draft.",
			},
			{
				title: "Reads",
				body: "Dashboard, PDF, Power BI PBIP, assistant. None of them recalculates.",
			},
		],
	},
	fr: {
		window: "Sources → pack → Bronze → build → Gold → lectures signées",
		steps: [
			{
				title: "Sources",
				body: "Postgres, Stripe, HubSpot ou CSV. HubSpot apporte les sociétés CRM pour l’identité. Les secrets restent dans le data plane.",
			},
			{
				title: "Pack",
				body: "saas_revenue est proposé depuis les streams. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon. Une personne active.",
			},
			{
				title: "Bronze",
				body: "Copie brute Parquet. Le SaaS ne stocke jamais une ligne client.",
			},
			{
				title: "Construction",
				body: "dbt unifie les sources. Staging, intermediate, puis Gold. Un test en échec bloque.",
			},
			{
				title: "Gold + Ossie",
				body: "Schéma étoile et métriques. Signer publie le brouillon.",
			},
			{
				title: "Lectures",
				body: "Tableau de bord, PDF, PBIP Power BI, assistant. Aucune ne recalcule.",
			},
		],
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
