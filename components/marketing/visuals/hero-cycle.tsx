"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { WindowChrome } from "@/components/marketing/primitives/figure";
import { SignedConsole } from "@/components/marketing/visuals/signed-console";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import { RECETTE } from "@/lib/marketing/recette-figures";

type HeroPhase = "sources" | "disagree" | "sign" | "signed";

const PHASES: HeroPhase[] = ["sources", "disagree", "sign", "signed"];
const PHASE_MS = 2600;
const MAX_MRR = RECETTE.cfoSheetValue;

const COPY: Localized<{
	sources: string;
	disagree: string;
	sign: string;
	stripe: string;
	cfo: string;
	signedSource: string;
	connected: string;
	secrets: string;
	ontology: string;
	proposed: string;
	choices: ReadonlyArray<readonly [string, string]>;
	catalog: ReadonlyArray<readonly [string, string]>;
}> = {
	en: {
		sources: "Sources · data plane",
		disagree: "Three tools · March 2025",
		sign: "Ontology proposed from sources",
		stripe: "Stripe",
		cfo: "CFO sheet",
		signedSource: "Signed MRR",
		connected: "Connected",
		secrets: "Secrets stay here. The SaaS never stores a customer row.",
		ontology: "Claims verified · domains proposed · nothing retained",
		proposed: "Candidate domains",
		choices: [
			["Annual", "Yearly price / 12"],
			["Discount", "Deducted while active"],
			["Trial", "0 until first paid period"],
			["Pause", "Excluded"],
			["Unpaid", "Counted until cancel"],
			["FX", "Fixed USD 0.92"],
		],
		catalog: [
			["Postgres", "Database"],
			["MySQL", "Database"],
			["Stripe", "SaaS"],
			["HubSpot", "SaaS"],
			["CSV", "File"],
			["Documents", "RAG"],
		],
	},
	fr: {
		sources: "Sources · data plane",
		disagree: "Trois outils · mars 2025",
		sign: "L’ontologie se propose depuis les sources",
		stripe: "Stripe",
		cfo: "Tableur DAF",
		signedSource: "MRR signé",
		connected: "Connecté",
		secrets:
			"Les secrets restent ici. Le SaaS ne stocke jamais une ligne client.",
		ontology: "Claims vérifiés · domaines proposés · rien de retenu",
		proposed: "Domaines candidats",
		choices: [
			["Annuel", "Prix annuel / 12"],
			["Remise", "Déduite tant que l’abonnement est actif"],
			["Essai", "0 jusqu’à la première période payée"],
			["Pause", "Exclue"],
			["Impayé", "Compté jusqu’à résiliation"],
			["Change", "USD fixe 0,92"],
		],
		catalog: [
			["Postgres", "Base"],
			["MySQL", "Base"],
			["Stripe", "SaaS"],
			["HubSpot", "SaaS"],
			["CSV", "Fichier"],
			["Documents", "RAG"],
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
		<div className="relative min-h-[32rem] bg-marketing-bg">
			<AnimatePresence mode="wait" initial={false}>
				<motion.div
					key={visiblePhase}
					initial={prefersReducedMotion ? false : { opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={prefersReducedMotion ? undefined : { opacity: 0 }}
					transition={{ duration: prefersReducedMotion ? 0 : 0.28 }}
				>
					{visiblePhase === "sources" ? (
						<SourcesScene copy={copy} />
					) : visiblePhase === "disagree" ? (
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

function SourcesScene({ copy }: { copy: (typeof COPY)[MarketingLocale] }) {
	return (
		<div>
			<WindowChrome title={copy.sources} />
			<ul className="grid gap-px bg-marketing-border sm:grid-cols-2">
				{copy.catalog.map(([name, family]) => (
					<li key={name} className="bg-marketing-bg px-5 py-4">
						<div className="flex items-baseline justify-between gap-3">
							<p className="font-mono text-xs text-marketing-signal">{name}</p>
							<p className="text-xs text-marketing-fg-muted">
								{copy.connected}
							</p>
						</div>
						<p className="mt-2 text-sm text-marketing-fg-muted">{family}</p>
					</li>
				))}
			</ul>
			<p className="border-t border-marketing-border px-5 py-4 text-sm text-marketing-fg-muted">
				{copy.secrets}
			</p>
		</div>
	);
}

function DisagreeScene({ copy }: { copy: (typeof COPY)[MarketingLocale] }) {
	const sources = [
		[copy.stripe, RECETTE.stripeMrr, RECETTE.stripeMrrValue, false],
		[copy.cfo, RECETTE.cfoSheet, RECETTE.cfoSheetValue, false],
		[copy.signedSource, RECETTE.signedMrr, RECETTE.signedMrrValue, true],
	] as const;

	return (
		<div>
			<WindowChrome title={copy.disagree} />
			<div className="grid gap-px bg-marketing-border sm:grid-cols-3">
				{sources.map(([label, value, amount, signed]) => (
					<div key={label} className="bg-marketing-bg p-5">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{label}
						</p>
						<p className="metric-figure mt-3 font-display text-2xl whitespace-nowrap text-marketing-fg">
							{value}
						</p>
						<div className="mt-4 h-1.5 bg-marketing-border">
							<span
								className={
									signed
										? "marketing-flare block h-full"
										: "block h-full bg-marketing-fg/25"
								}
								style={{ width: `${(amount / MAX_MRR) * 100}%` }}
							/>
						</div>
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
			<div className="border-b border-marketing-border px-5 py-4">
				<p className="font-mono text-xs text-marketing-signal">
					{copy.ontology}
				</p>
				<p className="mt-2 font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
					{copy.proposed}
				</p>
				<ul className="mt-2 flex flex-wrap gap-2">
					<li className="border border-marketing-border px-2 py-1 font-mono text-xs text-marketing-fg">
						published model
					</li>
					<li className="border border-marketing-border px-2 py-1 font-mono text-xs text-marketing-fg-muted">
						retained domain
					</li>
				</ul>
			</div>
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
