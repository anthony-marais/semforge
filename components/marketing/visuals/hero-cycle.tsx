"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { WindowChrome } from "@/components/marketing/primitives/figure";
import { SignedConsole } from "@/components/marketing/visuals/signed-console";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE } from "@/lib/marketing/recette-figures";

type HeroPhase = "disagree" | "sign" | "signed";

const PHASES: HeroPhase[] = ["disagree", "sign", "signed"];
const PHASE_MS = 2400;

const COPY: Localized<{
	disagree: string;
	sign: string;
	stripe: string;
	cfo: string;
	signedSource: string;
	choices: ReadonlyArray<readonly [string, string]>;
}> = {
	en: {
		disagree: "Three tools · March 2025",
		sign: "Definition · saas_revenue",
		stripe: "Stripe",
		cfo: "CFO sheet",
		signedSource: "Signed MRR",
		choices: [
			["Annual", "Yearly price / 12"],
			["Discount", "Deducted while active"],
			["Trial", "0 until first paid period"],
			["Pause", "Excluded"],
			["Unpaid", "Counted until cancel"],
			["FX", "Fixed USD 0.92"],
		],
	},
	fr: {
		disagree: "Trois outils · mars 2025",
		sign: "Définition · saas_revenue",
		stripe: "Stripe",
		cfo: "Tableur DAF",
		signedSource: "MRR signé",
		choices: [
			["Annuel", "Prix annuel / 12"],
			["Remise", "Déduite tant que l’abonnement est actif"],
			["Essai", "0 jusqu’à la première période payée"],
			["Pause", "Exclue"],
			["Impayé", "Compté jusqu’à résiliation"],
			["Change", "USD fixe 0,92"],
		],
	},
};

export function HeroCycle({ locale = "en" }: { locale?: MarketingLocale }) {
	const copy = COPY[locale];
	const prefersReducedMotion = useReducedMotion();
	const [phase, setPhase] = useState<HeroPhase>("signed");
	const visiblePhase = prefersReducedMotion ? "signed" : phase;

	useEffect(() => {
		if (prefersReducedMotion) return;

		const timer = window.setInterval(() => {
			setPhase((current) => {
				const index = PHASES.indexOf(current);
				return PHASES[(index + 1) % PHASES.length] ?? "signed";
			});
		}, PHASE_MS);

		return () => window.clearInterval(timer);
	}, [prefersReducedMotion]);

	return (
		<div className="relative min-h-[28rem] bg-marketing-bg">
			<AnimatePresence mode="wait" initial={false}>
				<motion.div
					key={visiblePhase}
					initial={prefersReducedMotion ? false : { opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={prefersReducedMotion ? undefined : { opacity: 0 }}
					transition={{ duration: prefersReducedMotion ? 0 : 0.28 }}
				>
					{visiblePhase === "disagree" ? (
						<DisagreeScene copy={copy} />
					) : visiblePhase === "sign" ? (
						<SignScene copy={copy} />
					) : (
						<SignedConsole locale={locale} />
					)}
				</motion.div>
			</AnimatePresence>
		</div>
	);
}

function DisagreeScene({ copy }: { copy: (typeof COPY)[MarketingLocale] }) {
	const sources = [
		[copy.stripe, RECETTE.stripeMrr],
		[copy.cfo, RECETTE.cfoSheet],
		[copy.signedSource, RECETTE.signedMrr],
	] as const;

	return (
		<div>
			<WindowChrome title={copy.disagree} />
			<div className="grid gap-px bg-marketing-border sm:grid-cols-3">
				{sources.map(([label, value]) => (
					<div key={label} className="bg-marketing-bg p-5">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{label}
						</p>
						<p className="metric-figure mt-3 font-display text-2xl whitespace-nowrap text-marketing-fg">
							{value}
						</p>
					</div>
				))}
			</div>
		</div>
	);
}

function SignScene({ copy }: { copy: (typeof COPY)[MarketingLocale] }) {
	return (
		<div>
			<WindowChrome title={copy.sign} />
			<ul className="divide-y divide-marketing-border">
				{copy.choices.map(([label, value]) => (
					<li
						key={label}
						className="flex items-baseline justify-between gap-4 px-5 py-3"
					>
						<span className="font-mono text-xs text-marketing-fg-subtle uppercase">
							{label}
						</span>
						<span className="text-sm text-marketing-fg">{value}</span>
					</li>
				))}
			</ul>
		</div>
	);
}
