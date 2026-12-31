import type { ReactNode } from "react";

import { SectionHead } from "@/components/marketing/primitives/section-head";
import { PathStepper } from "@/components/marketing/visuals/path-stepper";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";

const COPY: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
	steps: Array<{ title: string; body: string }>;
}> = {
	en: {
		kicker: "How it works",
		title: (
			<>
				From connected sources to a{" "}
				<span className="marketing-flare-text">signed</span> read.
			</>
		),
		lead: "The ontology proposes from the sources. A person retains. Signing publishes. If the sponsor does not sign, we stop.",
		steps: [
			{
				title: "Connect the sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV, or documents. Secrets stay in the data plane. The SaaS never stores a customer row.",
			},
			{
				title: "Let the ontology propose",
				body: "The engine reads the source catalog, then proposes types, properties, links, and mappings. A person retains. Nothing is published yet.",
			},
			{
				title: "Retain and bind",
				body: "Retain a discovered domain. Semforge compiles the tenant model. Bind each stream, then load Bronze.",
			},
			{
				title: "Build and check the draft",
				body: "dbt builds Bronze, Silver, and Gold. The workshop shows DAG, impact, drift, and preview. Compare draft and live. A failed quality check blocks publication.",
			},
			{
				title: "Sign the definition",
				body: "The owner or admin signs with 2FA. Signing publishes the draft. The hash freezes the tenant model, bindings, and Ossie metadata.",
			},
			{
				title: "Read the published model everywhere",
				body: "Dashboard, explorer, PDF, Power BI, and assistant read the signed model. RAG cites documents. A cited figure remains a signed figure.",
			},
		],
	},
	fr: {
		kicker: "Comment ça marche",
		title: (
			<>
				Des sources branchées à une lecture{" "}
				<span className="marketing-flare-text">signée</span>.
			</>
		),
		lead: "L’ontologie propose depuis les sources. Une personne retient. Signer publie. Si le sponsor ne signe pas, on s’arrête.",
		steps: [
			{
				title: "Brancher les sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV ou documents. Les secrets restent dans le data plane. Le SaaS ne stocke jamais une ligne client.",
			},
			{
				title: "Laisser l’ontologie proposer",
				body: "Le moteur lit le catalogue source, puis propose types, propriétés, liens et mappings. Une personne retient. Rien n’est encore publié.",
			},
			{
				title: "Retenir et lier",
				body: "Retenir un domaine découvert. Semforge compile le modèle tenant. Lier chaque stream, puis charger Bronze.",
			},
			{
				title: "Construire et contrôler le brouillon",
				body: "dbt construit Bronze, Silver et Gold. L’atelier montre DAG, impact, dérive et preview. Comparer brouillon et live. Un contrôle qualité en échec bloque la publication.",
			},
			{
				title: "Signer la définition",
				body: "L’owner ou l’admin signe avec la 2FA. Signer publie le brouillon. Le hash fige le modèle tenant, les liaisons et les métadonnées Ossie.",
			},
			{
				title: "Lire le modèle publié partout",
				body: "Tableau de bord, explorateur, PDF, Power BI et assistant lisent le modèle signé. Le RAG cite des documents. Un chiffre cité reste un chiffre signé.",
			},
		],
	},
};

export function HowItWorksSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];
	return (
		<section id="path" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<PathStepper locale={locale} steps={copy.steps} />
		</section>
	);
}
