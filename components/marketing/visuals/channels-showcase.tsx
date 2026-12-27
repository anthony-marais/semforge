"use client";

import { useState } from "react";

import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import { SignedConsole } from "@/components/marketing/visuals/signed-console";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";
import { cn } from "@/lib/utils";

const CHANNELS = ["dashboard", "pdf", "powerbi", "assistant"] as const;
type ChannelId = (typeof CHANNELS)[number];

const COPY: Localized<{
	caption: string;
	names: Record<ChannelId, string>;
	pdfTitle: string;
	pdfMetric: string;
	arr: string;
	paying: string;
	stripe: string;
	gap: string;
	powerTitle: string;
	powerFooter: string;
	measures: readonly string[];
	question: string;
	answer: string;
	chips: readonly string[];
	rag: string;
}> = {
	en: {
		caption: "Same definition, native format. None of them recalculates it.",
		names: {
			dashboard: "Dashboard",
			pdf: "PDF",
			powerbi: "Power BI",
			assistant: "Assistant",
		},
		pdfTitle: "Board report · March 2025",
		pdfMetric: "Signed MRR",
		arr: "ARR",
		paying: "Paying accounts",
		stripe: "Stripe MRR",
		gap: "Gap",
		powerTitle: "MRR · generated report",
		powerFooter: "Measures from mrr@1 · no hand-written DAX",
		measures: ["mrr", "arr", "paying_accounts"],
		question: "What was MRR in March 2025?",
		answer: "16 536,41 €. Definition mrr@1, quality pass.",
		chips: ["Approved metric", "Quality passed", "Read-only"],
		rag: "A document question stays on RAG. It never returns this amount.",
	},
	fr: {
		caption: "Même définition, format natif. Aucun canal ne la recalcule.",
		names: {
			dashboard: "Tableau de bord",
			pdf: "PDF",
			powerbi: "Power BI",
			assistant: "Assistant",
		},
		pdfTitle: "Reporting board · mars 2025",
		pdfMetric: "MRR signé",
		arr: "ARR",
		paying: "Comptes payants",
		stripe: "MRR Stripe",
		gap: "Écart",
		powerTitle: "MRR · rapport généré",
		powerFooter: "Mesures issues de mrr@1 · aucun DAX écrit à la main",
		measures: ["mrr", "arr", "paying_accounts"],
		question: "Quel est le MRR de mars 2025 ?",
		answer: "16 536,41 €. Définition mrr@1, qualité ok.",
		chips: ["Métrique approuvée", "Qualité ok", "Lecture seule"],
		rag: "Une question documentaire reste sur le RAG. Elle ne renvoie jamais ce montant.",
	},
};

export function ChannelsShowcase({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];
	const [active, setActive] = useState<ChannelId>("dashboard");

	return (
		<div>
			<div
				role="tablist"
				aria-label={copy.caption}
				className="flex flex-wrap gap-2"
			>
				{CHANNELS.map((id) => {
					const isActive = id === active;
					return (
						<button
							key={id}
							type="button"
							role="tab"
							aria-selected={isActive}
							onClick={() => setActive(id)}
							className={cn(
								"border px-3 py-2 text-sm",
								isActive
									? "border-marketing-signal text-marketing-fg"
									: "border-marketing-border text-marketing-fg-muted hover:text-marketing-fg",
							)}
						>
							{copy.names[id]}
						</button>
					);
				})}
			</div>
			<p className="mt-4 text-sm text-marketing-fg-muted">{copy.caption}</p>
			<div className="mt-6" role="tabpanel">
				<Figure caption={recetteCaption(locale)}>
					{active === "dashboard" ? (
						<SignedConsole locale={locale} compact />
					) : null}
					{active === "pdf" ? (
						<div className="bg-marketing-bg-elevated">
							<span className="marketing-flare block h-1 w-full" />
							<div className="p-6">
								<p className="font-display text-xl text-marketing-fg">
									{copy.pdfTitle}
								</p>
								<p className="mt-1 font-mono text-xs text-marketing-signal">
									{RECETTE.citation}
								</p>
								<div className="mt-6 grid gap-3 sm:grid-cols-3">
									<ChannelMetric
										label={copy.pdfMetric}
										value={RECETTE.signedMrr}
									/>
									<ChannelMetric label={copy.arr} value={RECETTE.arr} />
									<ChannelMetric label={copy.paying} value={RECETTE.paying} />
								</div>
								<dl className="mt-6 divide-y divide-marketing-border border-y border-marketing-border">
									<div className="flex items-baseline justify-between gap-4 py-3">
										<dt className="text-sm text-marketing-fg-muted">
											{copy.stripe}
										</dt>
										<dd className="metric-figure text-sm text-marketing-fg">
											{RECETTE.stripeMrr}
										</dd>
									</div>
									<div className="flex items-baseline justify-between gap-4 py-3">
										<dt className="text-sm text-marketing-fg-muted">
											{copy.gap}
										</dt>
										<dd className="metric-figure text-sm text-marketing-fg">
											{RECETTE.gap}
										</dd>
									</div>
								</dl>
							</div>
						</div>
					) : null}
					{active === "powerbi" ? (
						<div className="bg-marketing-bg">
							<WindowChrome title={copy.powerTitle} />
							<div className="grid gap-px bg-marketing-border sm:grid-cols-[12rem_minmax(0,1fr)]">
								<ul className="bg-marketing-bg p-4">
									{copy.measures.map((measure) => (
										<li
											key={measure}
											className="border-b border-marketing-border py-2 font-mono text-xs text-marketing-fg last:border-b-0"
										>
											{measure}
										</li>
									))}
								</ul>
								<div className="bg-marketing-bg p-6">
									<div className="grid gap-3 sm:grid-cols-3">
										<ChannelMetric label="MRR" value={RECETTE.signedMrr} />
										<ChannelMetric label={copy.arr} value={RECETTE.arr} />
										<ChannelMetric label={copy.paying} value={RECETTE.paying} />
									</div>
									<p className="mt-4 font-mono text-xs text-marketing-signal">
										{RECETTE.citation}
									</p>
									<p className="mt-4 text-sm text-marketing-fg-muted">
										{copy.powerFooter}
									</p>
								</div>
							</div>
						</div>
					) : null}
					{active === "assistant" ? (
						<div className="space-y-4 p-6">
							<p className="ml-8 border border-marketing-border p-3 text-sm text-marketing-fg">
								{copy.question}
							</p>
							<div className="mr-8 border border-marketing-border p-3">
								<p className="text-sm leading-6 text-marketing-fg-muted">
									{copy.answer}
								</p>
								<p className="metric-figure mt-3 font-display text-3xl text-marketing-fg">
									{RECETTE.signedMrr}
								</p>
							</div>
							<ul className="flex flex-wrap gap-2">
								{copy.chips.map((chip) => (
									<li
										key={chip}
										className="border border-marketing-border px-2 py-1 font-mono text-[11px] text-marketing-fg-subtle"
									>
										{chip}
									</li>
								))}
							</ul>
							<p className="text-sm text-marketing-fg-muted">{copy.rag}</p>
						</div>
					) : null}
				</Figure>
			</div>
		</div>
	);
}

function ChannelMetric({ label, value }: { label: string; value: string }) {
	return (
		<div className="border border-marketing-border p-3">
			<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
				{label}
			</p>
			<p className="metric-figure mt-2 font-display text-xl text-marketing-fg">
				{value}
			</p>
		</div>
	);
}
