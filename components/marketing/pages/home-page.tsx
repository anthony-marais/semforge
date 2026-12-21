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
			"Semforge connects sources, proposes the pack, builds Gold, and serves signed reads to the dashboard, PDF, Power BI, and assistant. Today: one signed MRR for SaaS teams.",
	},
	fr: {
		title: "Semforge — De vos sources à un chiffre signé",
		description:
			"Semforge branche les sources, propose le pack, construit le Gold, et sert des lectures signées au tableau de bord, au PDF, à Power BI et à l’assistant. Aujourd’hui : un seul MRR signé pour les éditeurs SaaS.",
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
					"No. Semforge is a data platform: sources, a proposed pack, Bronze, build, signed Gold, then reads that do not recalculate. Today one pack is published: saas_revenue. Recette live stays 1.0.0. 1.1.0 opens as a draft; movements and NRR appear after signature. Other domains come later.",
			},
			{
				question: "Who is it for right now?",
				answer:
					"European SaaS teams whose founder or CFO must sign MRR before a board, fundraise, or due diligence — and whose Stripe, product database, and spreadsheet already disagree. HubSpot brings CRM companies for identity.",
			},
			{
				question: "We already have a MRR dashboard. Why Semforge?",
				answer:
					"A MRR dashboard computes Stripe's MRR well. Semforge is for when the sources disagree and someone has to sign one figure: the choices are written, versioned, and signed, and every read cites mrr@version.",
			},
			{
				question: "How long until a first trusted MRR?",
				answer:
					"Packaged setup is about two weeks: sources connected, six definition choices signed, first board report. It stops if the sponsor does not sign.",
			},
			{
				question: "Does the assistant invent definitions?",
				answer:
					"No. It queries approved metrics, cites freshness and quality, and may explain a drop. It does not recalculate from raw tables or invent a figure.",
			},
			{
				question: "Do you replace Power BI?",
				answer:
					"No. Power BI stays where people read numbers. One signed definition feeds the Semforge dashboard, the PDF, and a generated PBIP.",
			},
			{
				question: "Is there a free trial?",
				answer:
					"No. The SaaS pack starts from €490 / month after a paid or design-partner setup.",
			},
		],
	},
	fr: {
		headline: "Questions",
		items: [
			{
				question: "Semforge est-il seulement un outil MRR ?",
				answer:
					"Non. Semforge est une plateforme data : sources, pack proposé, Bronze, construction, Gold signé, puis des lectures qui ne recalculent pas. Aujourd’hui un seul pack est publié : saas_revenue. La recette live reste 1.0.0. Le 1.1.0 s’ouvre en brouillon ; mouvements et NRR après signature. Les autres domaines viennent ensuite.",
			},
			{
				question: "À qui s’adresse Semforge aujourd’hui ?",
				answer:
					"Aux éditeurs SaaS européens dont le fondateur ou le DAF doit signer le MRR avant un board, une levée ou une due diligence — et dont Stripe, la base produit et le tableur ne sont déjà pas d’accord. HubSpot apporte les sociétés CRM pour l’identité.",
			},
			{
				question: "Nous avons déjà un dashboard MRR. Pourquoi Semforge ?",
				answer:
					"Un dashboard MRR calcule bien le MRR de Stripe. Semforge sert quand les sources divergent et que quelqu’un doit signer un chiffre : les choix sont écrits, versionnés et signés, et chaque lecture cite mrr@version.",
			},
			{
				question: "Combien de temps avant un premier MRR fiable ?",
				answer:
					"La mise en route packagée dure environ deux semaines : sources branchées, six choix de définition signés, premier reporting board. Elle s’arrête si le sponsor ne signe pas.",
			},
			{
				question: "L’assistant invente-t-il des définitions ?",
				answer:
					"Non. Il interroge les métriques approuvées, cite la fraîcheur et la qualité, et peut expliquer une baisse. Il ne recalcule pas à partir des tables brutes et n’invente pas de chiffre.",
			},
			{
				question: "Remplacez-vous Power BI ?",
				answer:
					"Non. Power BI reste là où l’on lit les chiffres. Une seule définition signée alimente le tableau de bord Semforge, le PDF et un PBIP généré.",
			},
			{
				question: "Y a-t-il un essai gratuit ?",
				answer:
					"Non. Le pack SaaS commence dès 490 € / mois après une mise en route payante ou design partner.",
			},
		],
	},
};

const TAGLINE: Localized<string> = {
	en: "Connect the sources. Propose the pack. Sign the Gold. Every dashboard, every deck, every answer then reads the same figure.",
	fr: "Branchez les sources. Proposez le pack. Signez le Gold. Chaque tableau de bord, chaque deck, chaque réponse lit ensuite le même chiffre.",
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
			"A 30-minute call is enough to see if the platform and the SaaS pack fit. Rough answers are fine.",
		questions: [
			"Board, fundraise, or due diligence within ~8 weeks?",
			"Are Stripe MRR and deck MRR the same number today?",
			"Who signs the figure before it goes out?",
			"Postgres, Stripe, HubSpot, or CSV — and who opens access?",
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
			"Un appel de 30 minutes suffit pour voir si la plateforme et le pack SaaS conviennent. Des réponses approximatives suffisent.",
		questions: [
			"Board, levée ou due diligence dans les ~8 semaines ?",
			"Le MRR Stripe et celui du deck sont-ils le même nombre aujourd’hui ?",
			"Qui signe le chiffre avant de l’envoyer ?",
			"Postgres, Stripe, HubSpot ou CSV — et qui ouvre l’accès ?",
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
