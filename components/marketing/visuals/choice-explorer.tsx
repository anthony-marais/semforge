"use client";

import { useState } from "react";

import { Figure, WindowChrome } from "@/components/marketing/primitives/figure";
import type { Localized, MarketingLocale } from "@/lib/marketing/i18n";
import {
	CFO_CHOICE_FLAGS,
	isCfoChoiceSet,
	isSignedChoiceSet,
	recetteChoiceMrr,
	SIGNED_CHOICE_FLAGS,
	type RecetteChoiceFlags,
} from "@/lib/marketing/recette-choice-figures";
import { RECETTE, recetteCaption } from "@/lib/marketing/recette-figures";
import { cn } from "@/lib/utils";

type ChoiceId = keyof RecetteChoiceFlags | "unpaid";

const COPY: Localized<{
	window: string;
	signedSet: string;
	cfoSet: string;
	result: string;
	signedHint: string;
	cfoHint: string;
	mixedHint: string;
	mixedTrailing: string;
	signedRef: string;
	unpaidLocked: string;
	choices: Record<ChoiceId, { label: string; signed: string; cfo: string }>;
}> = {
	en: {
		window: "Definition · saas_revenue",
		signedSet: "Signed defaults",
		cfoSet: "CFO sheet choices",
		result: "MRR · March 2025",
		signedHint: "Recette signed total",
		cfoHint: "Recette CFO sheet total",
		mixedHint: "Recomputed from the same recette rows, one choice at a time",
		mixedTrailing: "Recette recompute",
		signedRef: "Signed recette total",
		unpaidLocked: "Same choice in both recette sets",
		choices: {
			annual: {
				label: "Annual",
				signed: "Yearly price / 12",
				cfo: "Full amount in the billing month",
			},
			discount: {
				label: "Discount",
				signed: "Deducted while active",
				cfo: "Ignored",
			},
			trial: {
				label: "Trial",
				signed: "0 until first paid period",
				cfo: "Counted at planned price",
			},
			paused: {
				label: "Pause",
				signed: "Excluded",
				cfo: "Included",
			},
			unpaid: {
				label: "Unpaid",
				signed: "Counted until cancel",
				cfo: "Counted until cancel",
			},
			fx: {
				label: "FX",
				signed: "Fixed USD 0.92",
				cfo: "USD at 1",
			},
		},
	},
	fr: {
		window: "Définition · saas_revenue",
		signedSet: "Défauts signés",
		cfoSet: "Choix du tableur DAF",
		result: "MRR · mars 2025",
		signedHint: "Total signé de la recette",
		cfoHint: "Total tableur DAF de la recette",
		mixedHint: "Recalculé sur les mêmes lignes de recette, un choix à la fois",
		mixedTrailing: "Recalcul recette",
		signedRef: "Total signé de la recette",
		unpaidLocked: "Même choix dans les deux jeux de recette",
		choices: {
			annual: {
				label: "Annuel",
				signed: "Prix annuel / 12",
				cfo: "Montant entier le mois de facture",
			},
			discount: {
				label: "Remise",
				signed: "Déduite tant que l’abonnement est actif",
				cfo: "Ignorée",
			},
			trial: {
				label: "Essai",
				signed: "0 jusqu’à la première période payée",
				cfo: "Compté au prix prévu",
			},
			paused: {
				label: "Pause",
				signed: "Exclue",
				cfo: "Incluse",
			},
			unpaid: {
				label: "Impayé",
				signed: "Compté jusqu’à résiliation",
				cfo: "Compté jusqu’à résiliation",
			},
			fx: {
				label: "Change",
				signed: "USD fixe 0,92",
				cfo: "USD à 1",
			},
		},
	},
};

const FLAG_CHOICES: Array<keyof RecetteChoiceFlags> = [
	"annual",
	"discount",
	"trial",
	"paused",
	"fx",
];

export function ChoiceExplorer({
	locale = "en",
}: {
	locale?: MarketingLocale;
}) {
	const copy = COPY[locale];
	const [flags, setFlags] = useState<RecetteChoiceFlags>(SIGNED_CHOICE_FLAGS);
	const mrr = recetteChoiceMrr(flags);
	const isSigned = isSignedChoiceSet(flags);
	const isCfo = isCfoChoiceSet(flags);
	const hint = isSigned
		? copy.signedHint
		: isCfo
			? copy.cfoHint
			: copy.mixedHint;

	const setChoice = (id: keyof RecetteChoiceFlags, cfo: boolean) => {
		setFlags((current) => ({ ...current, [id]: cfo }));
	};

	return (
		<Figure caption={recetteCaption(locale)}>
			<div className="bg-marketing-bg text-left">
				<WindowChrome
					title={copy.window}
					trailing={
						<span className="font-mono text-[10px] tracking-[0.12em] text-marketing-signal uppercase">
							{isSigned
								? RECETTE.citation
								: isCfo
									? copy.cfoSet
									: copy.mixedTrailing}
						</span>
					}
				/>
				<div className="flex flex-wrap gap-2 border-b border-marketing-border px-4 py-3">
					<button
						type="button"
						aria-pressed={isSigned}
						onClick={() => setFlags(SIGNED_CHOICE_FLAGS)}
						className={cn(
							"border px-3 py-1.5 text-sm",
							isSigned
								? "border-marketing-fg text-marketing-fg"
								: "border-marketing-border text-marketing-fg-muted hover:border-marketing-fg hover:text-marketing-fg",
						)}
					>
						{copy.signedSet}
					</button>
					<button
						type="button"
						aria-pressed={isCfo}
						onClick={() => setFlags(CFO_CHOICE_FLAGS)}
						className={cn(
							"border px-3 py-1.5 text-sm",
							isCfo
								? "border-marketing-fg text-marketing-fg"
								: "border-marketing-border text-marketing-fg-muted hover:border-marketing-fg hover:text-marketing-fg",
						)}
					>
						{copy.cfoSet}
					</button>
				</div>
				<div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]">
					<ul className="divide-y divide-marketing-border">
						{FLAG_CHOICES.map((id) => {
							const choice = copy.choices[id];
							const isCfoChoice = flags[id];
							return (
								<li
									key={id}
									className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
								>
									<div>
										<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
											{choice.label}
										</p>
										<p className="mt-1 text-sm text-marketing-fg">
											{isCfoChoice ? choice.cfo : choice.signed}
										</p>
									</div>
									<div className="flex flex-wrap gap-2">
										<button
											type="button"
											aria-pressed={!isCfoChoice}
											onClick={() => setChoice(id, false)}
											className={cn(
												"border px-2.5 py-1 text-xs",
												!isCfoChoice
													? "border-marketing-fg text-marketing-fg"
													: "border-marketing-border text-marketing-fg-muted hover:text-marketing-fg",
											)}
										>
											{choice.signed}
										</button>
										<button
											type="button"
											aria-pressed={isCfoChoice}
											onClick={() => setChoice(id, true)}
											className={cn(
												"border px-2.5 py-1 text-xs",
												isCfoChoice
													? "border-marketing-fg text-marketing-fg"
													: "border-marketing-border text-marketing-fg-muted hover:text-marketing-fg",
											)}
										>
											{choice.cfo}
										</button>
									</div>
								</li>
							);
						})}
						<li className="px-4 py-4">
							<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
								{copy.choices.unpaid.label}
							</p>
							<p className="mt-1 text-sm text-marketing-fg">
								{copy.choices.unpaid.signed}
							</p>
							<p className="mt-2 text-xs text-marketing-fg-muted">
								{copy.unpaidLocked}
							</p>
						</li>
					</ul>
					<div className="border-t border-marketing-border p-5 lg:border-t-0 lg:border-l">
						<p className="font-mono text-[11px] tracking-[0.12em] text-marketing-fg-subtle uppercase">
							{copy.result}
						</p>
						<p className="metric-figure mt-3 font-display text-4xl whitespace-nowrap text-marketing-fg">
							{mrr}
						</p>
						<p className="mt-3 text-sm leading-6 text-marketing-fg-muted">
							{hint}
						</p>
						{isSigned ? (
							<span className="marketing-flare mt-4 block h-1 w-full" />
						) : (
							<p className="mt-4 border-t border-marketing-border pt-4 text-sm text-marketing-fg-muted">
								{copy.signedRef}
								<span className="metric-figure mt-1 block text-marketing-fg">
									{RECETTE.signedMrr}
								</span>
							</p>
						)}
					</div>
				</div>
			</div>
		</Figure>
	);
}
