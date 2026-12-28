import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { ChoiceSection } from "@/components/marketing/sections/choice-section";
import {
	CtaSection,
	type CtaContent,
} from "@/components/marketing/sections/cta-section";
import { FaqSection } from "@/components/marketing/sections/faq-section";
import { HeroSection } from "@/components/marketing/sections/hero-section";
import {
	ProblemSection,
	SegmentsSection,
	StatusSection,
} from "@/components/marketing/sections/home-story-sections";
import { HowItWorksSection } from "@/components/marketing/sections/how-it-works-section";
import { OfferTeaser } from "@/components/marketing/sections/offer-section";
import { PlatformSection } from "@/components/marketing/sections/platform-section";
import { AssistantSection } from "@/components/marketing/sections/product-sections";
import { BoardReportSection } from "@/components/marketing/sections/product-sections";
import { ChannelsSection } from "@/components/marketing/sections/product-sections";
import { ReconcileSection } from "@/components/marketing/sections/product-sections";
import { SovereigntySection } from "@/components/marketing/sections/product-sections";
import { type Localized, type MarketingLocale } from "@/lib/marketing/i18n";

export const HOME_META: Localized<{ title: string; description: string }> = {
	en: {
		title: "Semforge — From your sources to a signed figure",
		description:
			"Semforge connects sources, proposes domains, builds a medallion, and publishes signed Ossie models. Reporting tools and LLMs read those models. saas_revenue remains the proof pack.",
	},
	fr: {
		title: "Semforge — De vos sources à un chiffre signé",
		description:
			"Semforge connecte les sources, propose les domaines, construit un médaillon, et publie des modèles Ossie signés. Les outils de reporting et les LLM lisent ces modèles. saas_revenue reste le pack de preuve.",
	},
};

const FAQ: Localized<{
	headline: string;
	items: Array<{ question: string; answer: string }>;
}> = {
	en: {
		headline: "Questions",
		items: [
			{
				question: "Is Semforge only an MRR tool?",
				answer:
					"Semforge is a horizontal data platform: sources, then domain ontology and mapping, activation, medallion, signed Ossie, then reads. saas_revenue is the proof pack. Recette live stays 1.0.0. 1.1.0 opens as a draft; movements and NRR appear after signature. ops_health is a second published pack.",
			},
			{
				question: "Who is it for right now?",
				answer:
					"Any organization that must sign a figure from disagreeing sources. The first commercial domain is the SaaS revenue pack, for European teams whose founder or CFO signs MRR before a board, fundraise, or due diligence.",
			},
			{
				question: "We already have a MRR dashboard. Why Semforge?",
				answer:
					"A MRR dashboard computes Stripe's MRR well. Semforge is for when the sources disagree and someone has to sign one figure: the choices are written, versioned, and signed, and every read cites mrr@version.",
			},
			{
				question: "How long until a first trusted figure?",
				answer:
					"Packaged SaaS setup is about two weeks: sources connected, ontology proposed, six definition choices signed, first board report. Setup stops if the sponsor does not sign.",
			},
			{
				question: "Does the assistant invent definitions?",
				answer:
					"The assistant reads the signed Ossie catalogue, chooses a metric, and the code reads Gold. The answer cites the version. A documentary RAG excerpt never produces an amount.",
			},
			{
				question: "Do you replace Power BI?",
				answer:
					"Power BI stays where people read numbers. One signed Ossie model feeds the Semforge dashboard, the PDF, and a compiled PBIP. The BI role reads live Gold.",
			},
			{
				question: "Is there a free trial?",
				answer:
					"No. We start with a 30-minute call about your sources and the figure to sign.",
			},
		],
	},
	fr: {
		headline: "Questions",
		items: [
			{
				question: "Semforge est-il seulement un outil MRR ?",
				answer:
					"Semforge est une plateforme data horizontale : sources, puis ontologie de domaine et mapping, activation, médaillon, Ossie signé, puis lectures. saas_revenue est le pack de preuve. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature. ops_health est un second pack publié.",
			},
			{
				question: "À qui s’adresse Semforge aujourd’hui ?",
				answer:
					"À toute organisation qui doit signer un chiffre quand les sources divergent. Le premier domaine commercial est le pack revenus SaaS, pour les équipes européennes dont le fondateur ou le DAF signe le MRR avant un board, une levée ou une due diligence.",
			},
			{
				question: "Nous avons déjà un dashboard MRR. Pourquoi Semforge ?",
				answer:
					"Un dashboard MRR calcule bien le MRR de Stripe. Semforge sert quand les sources divergent et que quelqu’un doit signer un chiffre : les choix sont écrits, versionnés et signés, et chaque lecture cite mrr@version.",
			},
			{
				question: "Combien de temps avant un premier chiffre fiable ?",
				answer:
					"La mise en route packagée SaaS dure environ deux semaines : sources branchées, ontologie proposée, six choix de définition signés, premier reporting board. Elle s’arrête si le sponsor ne signe pas.",
			},
			{
				question: "L’assistant invente-t-il des définitions ?",
				answer:
					"L’assistant lit le catalogue Ossie signé, choisit une métrique, et le code lit le Gold. La réponse cite la version. Un extrait RAG documentaire ne produit aucun montant.",
			},
			{
				question: "Remplacez-vous Power BI ?",
				answer:
					"Power BI reste là où l’on lit les chiffres. Un modèle Ossie signé alimente le tableau de bord Semforge, le PDF et un PBIP compilé. Le rôle BI lit le Gold live.",
			},
			{
				question: "Y a-t-il un essai gratuit ?",
				answer:
					"Non. On commence par un appel de 30 minutes autour de vos sources et du chiffre à signer.",
			},
		],
	},
};

const TAGLINE: Localized<string> = {
	en: "Connect the sources. Read the domain ontology. Map concepts to streams. Activate a domain. Sign the Ossie model. Every dashboard, every deck, every answer then reads the same figure.",
	fr: "Branchez les sources. Lisez l’ontologie de domaine. Mappez les concepts. Activez un domaine. Signez le modèle Ossie. Chaque tableau de bord, chaque deck, chaque réponse lit ensuite le même chiffre.",
};

const CTA: Localized<CtaContent> = {
	en: {
		headline: (
			<>
				Put your sources under{" "}
				<span className="marketing-flare-text">signed</span> contract.
			</>
		),
		description:
			"A 30-minute call is enough to see if the platform and a first domain fit. Rough answers are fine.",
		questions: [
			"Which figure must someone sign before it goes out?",
			"Which sources already disagree on that figure?",
			"Who signs, and who only reads?",
			"Postgres, MySQL, Stripe, HubSpot, CSV, or documents — and who opens access?",
		],
		primaryCta: {
			text: "Talk about your project",
			href: "/contact?intent=saas",
		},
		secondaryCta: { text: "For SaaS teams", href: "/saas" },
	},
	fr: {
		kicker: "Avant de signer",
		headline: (
			<>
				Placez vos sources sous contrat{" "}
				<span className="marketing-flare-text">signé</span>.
			</>
		),
		description:
			"Un appel de 30 minutes suffit pour voir si la plateforme et un premier domaine conviennent. Des réponses approximatives suffisent.",
		questions: [
			"Quel chiffre quelqu’un doit-il signer avant de l’envoyer ?",
			"Quelles sources divergent déjà sur ce chiffre ?",
			"Qui signe, et qui lit seulement ?",
			"Postgres, MySQL, Stripe, HubSpot, CSV ou documents — et qui ouvre l’accès ?",
		],
		primaryCta: {
			text: "Parler de votre projet",
			href: "/contact?intent=saas",
		},
		secondaryCta: { text: "Pour les éditeurs SaaS", href: "/saas" },
	},
};

export function HomePage({ locale }: { locale: MarketingLocale }) {
	return (
		<>
			<HeroSection locale={locale} />
			<section className="border-b border-marketing-border py-20 lg:py-24">
				<MarketingFrame className="px-6 lg:px-10">
					<p className="tracking-display-tight max-w-2xl font-display text-4xl text-balance text-marketing-fg sm:text-5xl">
						{TAGLINE[locale]}
					</p>
				</MarketingFrame>
			</section>
			<PlatformSection locale={locale} />
			<ProblemSection locale={locale} />
			<SegmentsSection locale={locale} />
			<HowItWorksSection locale={locale} />
			<ChoiceSection locale={locale} />
			<ReconcileSection locale={locale} />
			<BoardReportSection locale={locale} />
			<ChannelsSection locale={locale} />
			<AssistantSection locale={locale} />
			<StatusSection locale={locale} />
			<SovereigntySection locale={locale} />
			<div className="marketing-light">
				<OfferTeaser locale={locale} />
			</div>
			<FaqSection content={FAQ[locale]} />
			<CtaSection content={CTA[locale]} />
		</>
	);
}
