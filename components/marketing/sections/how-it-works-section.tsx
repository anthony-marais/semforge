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
		lead: "Setup follows five steps, then every channel reads the published figure. Packaged setup is about two weeks. If the sponsor does not sign, we stop.",
		steps: [
			{
				title: "Connect the sources",
				body: "Postgres, Stripe, HubSpot, or a CSV. HubSpot brings CRM companies for identity. Secrets stay in the data plane. The SaaS never stores a customer row.",
			},
			{
				title: "Activate the pack",
				body: "Semforge proposes saas_revenue from the streams and scores the bindings. A person activates. Recette live stays 1.0.0. 1.1.0 opens as a draft; movements and NRR appear after signature.",
			},
			{
				title: "Bind streams and choices",
				body: "Map each pack input to a connection. Set the six calculation choices. Bronze is already the raw copy.",
			},
			{
				title: "Check the draft",
				body: "Build Gold, compare draft and live, review identity pairs. A failed quality check blocks publication.",
			},
			{
				title: "Sign the definition",
				body: "The founder or CFO signs with 2FA. Signing publishes the draft. The hash freezes pack, bindings, and parameters.",
			},
			{
				title: "Read the same figure everywhere",
				body: "Board report, dashboard, PDF, Power BI, and assistant read the signed metric. None of them recalculates it.",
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
		lead: "La mise en route suit cinq étapes, puis chaque canal lit le chiffre publié. La voie packagée dure environ deux semaines. Si le sponsor ne signe pas, on s’arrête.",
		steps: [
			{
				title: "Brancher les sources",
				body: "Postgres, Stripe, HubSpot ou un CSV. HubSpot apporte les sociétés CRM pour l’identité. Les secrets restent dans le data plane. Le SaaS ne stocke jamais une ligne client.",
			},
			{
				title: "Activer le pack",
				body: "Semforge propose saas_revenue depuis les streams et score les liaisons. Une personne active. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature.",
			},
			{
				title: "Lier streams et choix",
				body: "Mapper chaque entrée du pack à une connexion. Poser les six choix de calcul. Le Bronze est déjà la copie brute.",
			},
			{
				title: "Contrôler le brouillon",
				body: "Construire le Gold, comparer brouillon et live, relire les paires d’identité. Un contrôle qualité en échec bloque la publication.",
			},
			{
				title: "Signer la définition",
				body: "Le fondateur ou le DAF signe avec la 2FA. Signer publie le brouillon. Le hash fige pack, liaisons et paramètres.",
			},
			{
				title: "Lire le même chiffre partout",
				body: "Reporting board, tableau de bord, PDF, Power BI et assistant lisent la métrique signée. Aucun d’eux ne le recalcule.",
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
