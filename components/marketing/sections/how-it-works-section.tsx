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
		lead: "The ontology proposes. A person activates. Signing publishes. Packaged SaaS setup is about two weeks. If the sponsor does not sign, we stop.",
		steps: [
			{
				title: "Connect the sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV, or documents. Secrets stay in the data plane. The SaaS never stores a customer row.",
			},
			{
				title: "Let the ontology propose",
				body: "The engine reads schemas and Bronze, then proposes terms, keys, bindings, and candidate packs. Construction asks no business question. A person still activates.",
			},
			{
				title: "Activate and bind",
				body: "Choose a pack, map each input to a connection, set the parameters. saas_revenue is the proof pack. Recette live stays 1.0.0. 1.1.0 opens as a draft.",
			},
			{
				title: "Build and check the draft",
				body: "dbt builds Bronze, Silver, and Gold. The workshop shows DAG, impact, drift, and preview. Compare draft and live. A failed quality check blocks publication.",
			},
			{
				title: "Sign the definition",
				body: "The owner or admin signs with 2FA. Signing publishes the draft. The hash freezes pack, bindings, parameters, and Ossie metadata.",
			},
			{
				title: "Read the same figure everywhere",
				body: "Dashboard, PDF, Power BI, and assistant read the signed metric. RAG cites documents. A cited figure remains a signed figure.",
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
		lead: "L’ontologie propose. Une personne active. Signer publie. La voie packagée SaaS dure environ deux semaines. Si le sponsor ne signe pas, on s’arrête.",
		steps: [
			{
				title: "Brancher les sources",
				body: "Postgres, MySQL, Stripe, HubSpot, CSV ou documents. Les secrets restent dans le data plane. Le SaaS ne stocke jamais une ligne client.",
			},
			{
				title: "Laisser l’ontologie proposer",
				body: "Le moteur lit les schémas et le Bronze, puis propose termes, clés, liaisons et packs candidats. La construction ne pose aucune question métier. Une personne active encore.",
			},
			{
				title: "Activer et lier",
				body: "Choisir un pack, mapper chaque entrée à une connexion, poser les paramètres. saas_revenue est le pack de preuve. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon.",
			},
			{
				title: "Construire et contrôler le brouillon",
				body: "dbt construit Bronze, Silver et Gold. L’atelier montre DAG, impact, dérive et preview. Comparer brouillon et live. Un contrôle qualité en échec bloque la publication.",
			},
			{
				title: "Signer la définition",
				body: "L’owner ou l’admin signe avec la 2FA. Signer publie le brouillon. Le hash fige pack, liaisons, paramètres et métadonnées Ossie.",
			},
			{
				title: "Lire le même chiffre partout",
				body: "Tableau de bord, PDF, Power BI et assistant lisent la métrique signée. Le RAG cite des documents. Un chiffre cité reste un chiffre signé.",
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
