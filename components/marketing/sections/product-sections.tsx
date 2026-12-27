import type { ReactNode } from "react";

import { MarketingFrame } from "@/components/marketing/primitives/frame";
import { SectionHead } from "@/components/marketing/primitives/section-head";
import { AssistantDossier } from "@/components/marketing/visuals/assistant-dossier";
import { BoardReportVisual } from "@/components/marketing/visuals/board-report";
import { ChannelsShowcase } from "@/components/marketing/visuals/channels-showcase";
import { ReconcileGap } from "@/components/marketing/visuals/reconcile-gap";
import { TwoPlanes } from "@/components/marketing/visuals/two-planes";
import Link from "@/components/routing/link";
import {
	localizeHref,
	type Localized,
	type MarketingLocale,
} from "@/lib/marketing/i18n";

const RECONCILE: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "Reconcile",
		title: (
			<>
				When Stripe and the signed MRR disagree, the gap is{" "}
				<span className="marketing-flare-text">explained</span>.
			</>
		),
		lead: "The sponsor sees why the figure is that figure: period, nulls, joins, and the six signed choices.",
	},
	fr: {
		kicker: "Réconcilier",
		title: (
			<>
				Quand Stripe et le MRR signé divergent, l’écart est{" "}
				<span className="marketing-flare-text">expliqué</span>.
			</>
		),
		lead: "Le sponsor voit pourquoi le chiffre est celui-là : période, nuls, jointures, et les six choix signés.",
	},
};

export function ReconcileSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = RECONCILE[locale];
	return (
		<section id="product" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<ReconcileGap locale={locale} />
			</MarketingFrame>
		</section>
	);
}

const BOARD: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "Board report",
		title: (
			<>
				One page the board can{" "}
				<span className="marketing-flare-text">sign</span>.
			</>
		),
		lead: "The signed_mrr report cites the metric, the version, the freshness, and the quality. Print it. Do not rebuild it.",
	},
	fr: {
		kicker: "Reporting board",
		title: (
			<>
				Une page que le board peut{" "}
				<span className="marketing-flare-text">signer</span>.
			</>
		),
		lead: "Le rapport signed_mrr cite la métrique, la version, la fraîcheur et la qualité. On l’imprime. On ne le reconstruit pas.",
	},
};

export function BoardReportSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = BOARD[locale];
	return (
		<section id="board" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<BoardReportVisual locale={locale} />
			</MarketingFrame>
		</section>
	);
}

const CHANNELS: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "Channels",
		title: (
			<>
				Dashboard, PDF, Power BI, assistant —{" "}
				<span className="marketing-flare-text">one</span> figure.
			</>
		),
		lead: "Power BI and Excel stay where people already read numbers. They read the signed Ossie model. They do not invent a second figure.",
	},
	fr: {
		kicker: "Canaux",
		title: (
			<>
				Tableau de bord, PDF, Power BI, assistant —{" "}
				<span className="marketing-flare-text">un</span> chiffre.
			</>
		),
		lead: "Power BI et Excel restent là où l’on lit déjà les chiffres. Ils lisent le modèle Ossie signé. Ils n’inventent pas un second chiffre.",
	},
};

export function ChannelsSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = CHANNELS[locale];
	return (
		<section id="channels" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<ChannelsShowcase locale={locale} />
			</MarketingFrame>
		</section>
	);
}

const ASSISTANT: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
}> = {
	en: {
		kicker: "Assistant",
		title: (
			<>
				It cites the signed metric — or it{" "}
				<span className="marketing-flare-text">stays quiet</span>.
			</>
		),
		lead: "The assistant reads the signed Ossie catalogue. The code reads Gold through query_metric. A documentary RAG excerpt cites a source. It never produces an amount.",
	},
	fr: {
		kicker: "Assistant",
		title: (
			<>
				Il cite la métrique signée — ou il{" "}
				<span className="marketing-flare-text">se tait</span>.
			</>
		),
		lead: "L’assistant lit le catalogue Ossie signé. Le code lit le Gold via query_metric. Un extrait RAG documentaire cite une source. Il ne produit aucun montant.",
	},
};

export function AssistantSection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = ASSISTANT[locale];
	return (
		<section id="assistant" className="scroll-mt-14 pt-16 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<AssistantDossier locale={locale} />
			</MarketingFrame>
		</section>
	);
}

const SOVEREIGNTY: Localized<{
	kicker: string;
	title: ReactNode;
	lead: string;
	items: Array<{ title: string; body: string }>;
	cta: string;
}> = {
	en: {
		kicker: "Placement",
		title: (
			<>
				Two planes. One door. Files stay where the{" "}
				<span className="marketing-flare-text">contract</span> says.
			</>
		),
		lead: "The SaaS holds accounts and audit. The data plane holds sources, secrets, the medallion, and Gold.",
		items: [
			{
				title: "EU by default",
				body: "Hosted placement in the EU. Another country, or your own network, is named in the contract.",
			},
			{
				title: "No customer row in the SaaS",
				body: "The control plane stores organisations, roles, and audit. Source secrets never leave the plane.",
			},
		],
		cta: "Security & placement",
	},
	fr: {
		kicker: "Placement",
		title: (
			<>
				Deux plans. Une porte. Les fichiers restent où le{" "}
				<span className="marketing-flare-text">contrat</span> le dit.
			</>
		),
		lead: "Le SaaS tient les comptes et l’audit. Le data plane tient les sources, les secrets, le médaillon et le Gold.",
		items: [
			{
				title: "UE par défaut",
				body: "Placement hébergé dans l’UE. Un autre pays, ou votre propre réseau, est nommé dans le contrat.",
			},
			{
				title: "Aucune ligne client dans le SaaS",
				body: "Le control plane stocke organisations, rôles et audit. Les secrets de source ne quittent pas le plane.",
			},
		],
		cta: "Sécurité et placement",
	},
};

export function SovereigntySection({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = SOVEREIGNTY[locale];
	return (
		<section id="placement" className="scroll-mt-14 pt-16 pb-8 lg:pt-24">
			<SectionHead kicker={copy.kicker} title={copy.title} lead={copy.lead} />
			<MarketingFrame className="mt-12 px-6 lg:px-10">
				<TwoPlanes locale={locale} />
			</MarketingFrame>
			<div className="mt-12 border-y border-marketing-border">
				<MarketingFrame className="grid sm:grid-cols-2 lg:border-x lg:border-marketing-border">
					{copy.items.map((item) => (
						<article
							key={item.title}
							className="border-b border-marketing-border p-6 sm:border-b-0 sm:odd:border-r lg:p-8"
						>
							<h3 className="font-display text-xl text-marketing-fg">
								{item.title}
							</h3>
							<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
								{item.body}
							</p>
						</article>
					))}
				</MarketingFrame>
			</div>
			<MarketingFrame className="flex justify-end px-6 py-6 lg:px-10">
				<Link
					href={localizeHref("/security", locale)}
					className="marketing-btn marketing-btn-ghost"
				>
					{copy.cta} <span aria-hidden>→</span>
				</Link>
			</MarketingFrame>
		</section>
	);
}
