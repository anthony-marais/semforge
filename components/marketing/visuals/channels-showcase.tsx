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
	powerTitle: string;
	powerFooter: string;
	question: string;
	answer: string;
	chips: readonly string[];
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
		powerTitle: "MRR · generated report",
		powerFooter: "Measures from mrr@1 · no hand-written DAX",
		question: "What was MRR in March 2025?",
		answer: "16 536,41 €. Definition mrr@1, quality pass.",
		chips: ["Approved metric", "Quality passed", "Read-only"],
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
		powerTitle: "MRR · rapport généré",
		powerFooter: "Mesures issues de mrr@1 · aucun DAX écrit à la main",
		question: "Quel est le MRR de mars 2025 ?",
		answer: "16 536,41 €. Définition mrr@1, qualité ok.",
		chips: ["Métrique approuvée", "Qualité ok", "Lecture seule"],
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
						<div className="bg-marketing-bg-elevated p-6">
							<p className="font-display text-xl text-marketing-fg">
								{copy.pdfTitle}
							</p>
							<p className="mt-6 font-mono text-xs text-marketing-fg-subtle uppercase">
								{copy.pdfMetric}
							</p>
							<p className="metric-figure mt-2 font-display text-4xl text-marketing-fg">
								{RECETTE.signedMrr}
							</p>
							<p className="mt-2 font-mono text-xs text-marketing-signal">
								{RECETTE.citation}
							</p>
						</div>
					) : null}
					{active === "powerbi" ? (
						<div className="bg-marketing-bg">
							<WindowChrome title={copy.powerTitle} />
							<div className="p-6">
								<p className="font-mono text-xs text-marketing-fg-subtle uppercase">
									MRR
								</p>
								<p className="metric-figure mt-2 font-display text-4xl text-marketing-fg">
									{RECETTE.signedMrr}
								</p>
								<p className="mt-6 text-sm text-marketing-fg-muted">
									{copy.powerFooter}
								</p>
							</div>
						</div>
					) : null}
					{active === "assistant" ? (
						<div className="space-y-4 p-6">
							<p className="border border-marketing-border p-3 text-sm text-marketing-fg">
								{copy.question}
							</p>
							<p className="text-sm leading-6 text-marketing-fg-muted">
								{copy.answer}
							</p>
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
						</div>
					) : null}
				</Figure>
			</div>
		</div>
	);
}
