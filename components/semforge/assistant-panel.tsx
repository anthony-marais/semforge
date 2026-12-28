"use client";

import { useState } from "react";

import Link from "@/components/routing/link";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { metricTitle } from "@/lib/semforge/metric-title";
import {
	formatParisDate,
	periodLabel,
	textValue,
	truncateHash,
} from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

const RECETTE_QUESTION = "Quel est le MRR de mars 2025 ?";

function frenchAnswer(text: string, metric?: string): string {
	if (!metric) return text;
	return text.replace(
		new RegExp(`Count of ${metric.replace(/_count$/, "")}|${metric}`, "i"),
		metricTitle(metric),
	);
}

const FALLBACK_QUESTIONS = [
	RECETTE_QUESTION,
	"Quel est le MRR d’octobre 2026 ?",
	"Quel était le MRR en mars ?",
	"Quel est l’ARR de mars 2025 ?",
	"Pourquoi le MRR diffère-t-il de Stripe en mars 2025 ?",
];

type Dossier = {
	definition?: {
		version?: number;
		parameters?: Record<string, unknown>;
		content_hash?: string;
	} | null;
	controls?: {
		period?: string;
		nulls?: number;
		join?: string;
		status?: Array<{ status_reason: string; n: number; excluded?: string }>;
	} | null;
	citations?: Array<{ version: string; data_as_of?: string; quality?: string }>;
};

type AskResult = {
	text: string;
	value?: string;
	metric?: string;
	period?: string;
	citations?: Array<{ version: string }>;
	dossier: Dossier;
	refused?: boolean;
	reason?: string;
};

type Turn = {
	question: string;
	result: AskResult;
};

type MetricCatalog = Array<{
	name: string;
	label: string;
	signed: boolean;
	domain?: string;
	unit?: string;
}>;

function ProofDossier({
	dossier,
	period,
	citationVersion,
}: {
	dossier?: Dossier;
	period?: string;
	citationVersion?: string;
}) {
	const citation = dossier?.citations?.[0];
	return (
		<div className="grid gap-3 md:grid-cols-3">
			<Card>
				<CardHeader>
					<CardTitle className="text-base">Définition</CardTitle>
				</CardHeader>
				<CardContent className="space-y-1 text-sm">
					<p>Version {dossier?.definition?.version ?? "—"}</p>
					<p className="text-xs break-all text-muted-foreground">
						{dossier?.definition?.content_hash
							? truncateHash(dossier.definition.content_hash, 16)
							: "La définition signée se charge avec la première réponse"}
					</p>
					{Object.entries(dossier?.definition?.parameters ?? {}).map(
						([key, value]) => (
							<p key={key}>
								{key}: {textValue(value)}
							</p>
						),
					)}
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle className="text-base">Contrôles</CardTitle>
				</CardHeader>
				<CardContent className="space-y-1 text-sm">
					<p>
						Période{" "}
						{dossier?.controls?.period || period
							? periodLabel(dossier?.controls?.period ?? period)
							: "—"}
					</p>
					<p>Jointure {dossier?.controls?.join ?? "—"}</p>
					<p>Nuls {dossier?.controls?.nulls ?? "—"}</p>
					{(dossier?.controls?.status ?? []).map((row) => (
						<p key={row.status_reason}>
							{row.status_reason}: {row.n}
						</p>
					))}
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle className="text-base">Citation</CardTitle>
				</CardHeader>
				<CardContent className="space-y-1 text-sm">
					<p>{citation?.version ?? citationVersion ?? "—"}</p>
					<p className="text-muted-foreground">
						Au {formatParisDate(citation?.data_as_of)}
					</p>
					<p className="text-muted-foreground">
						Qualité {citation?.quality ?? "—"}
					</p>
				</CardContent>
			</Card>
		</div>
	);
}

export function AssistantPanel() {
	const domain = useActiveDomain();
	const pack = trpc.semforge.pack.useQuery({ id: domain });
	const metrics = trpc.semforge.metrics.useQuery(undefined, { retry: false });
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ retry: false },
	);
	const signedDefinition = (
		definition.data as
			| {
					signed?: {
						version?: number;
						parameters?: Record<string, unknown>;
						content_hash?: string;
					} | null;
			  }
			| undefined
	)?.signed;
	const pendingDossier: Dossier = {
		definition: signedDefinition ?? null,
	};
	const packSuggestions = (pack.data as { suggestions?: string[] } | undefined)
		?.suggestions;
	const signedMetrics = (
		(metrics.data as MetricCatalog | undefined) ?? []
	).filter((item) => item.signed && (!item.domain || item.domain === domain));
	const signedMetricKey = signedMetrics.map((item) => item.name).join(",");
	const isRevenueDomain = domain === "saas_revenue";
	const questions = !isRevenueDomain
		? signedMetricKey
			? signedMetricKey
					.split(",")
					.map((name) => `Quel est ${metricTitle(name)} (${name}) ?`)
			: []
		: [
				...new Set([
					RECETTE_QUESTION,
					...(packSuggestions ?? []),
					...FALLBACK_QUESTIONS,
				]),
			];
	const defaultQuestion = questions[0] ?? RECETTE_QUESTION;
	const [questionState, setQuestionState] = useState({
		domain,
		value: "",
	});
	const question =
		questionState.domain === domain && questionState.value
			? questionState.value
			: defaultQuestion;
	const setQuestion = (value: string) => {
		setQuestionState({ domain, value });
	};
	const [history, setHistory] = useState<Turn[]>([]);
	const ask = trpc.semforge.ask.useMutation({
		onSuccess: (data, variables) => {
			setHistory((current) => [
				...current,
				{ question: variables.question, result: data as AskResult },
			]);
		},
	});
	const latest = history.at(-1);
	const result = latest?.result;
	const dossier = result?.dossier;
	const reportPeriod = result?.period ?? dossier?.controls?.period;

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				{isRevenueDomain
					? "Mars désigne mars 2026 dans cette série. L’assistant cite un chiffre signé et n’invente aucun montant."
					: "L’assistant cite un chiffre signé du domaine actif et n’invente aucun montant."}
			</p>
			<div className="flex flex-wrap gap-2">
				{questions.map((item) => (
					<Button
						key={item}
						variant="outline"
						onClick={() => setQuestion(item)}
					>
						{item}
					</Button>
				))}
			</div>
			<div className="flex gap-2">
				<Input value={question} onChange={(e) => setQuestion(e.target.value)} />
				<Button
					onClick={() => ask.mutate({ question })}
					disabled={ask.isPending}
				>
					Demander
				</Button>
			</div>
			{ask.isError ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>L’assistant n’a pas pu répondre.</p>
						<p className="text-muted-foreground">
							Réessayez la même question, ou ouvrez Rapports pour le mois signé.
						</p>
					</CardContent>
				</Card>
			) : null}
			{history.length === 0 ? (
				<Card>
					<CardHeader>
						<CardTitle>Dossier de preuve</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						<p className="text-muted-foreground">
							Chaque réponse ouvre un dossier : définition signée, contrôles de
							calcul, et citation du chiffre.
						</p>
						<ProofDossier dossier={pendingDossier} />
					</CardContent>
				</Card>
			) : null}
			{history.length > 1 ? (
				<Card>
					<CardHeader>
						<CardTitle>Historique</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						{history.slice(0, -1).map((turn, index) => (
							<button
								key={`${turn.question}-${index}`}
								type="button"
								className="block text-left underline"
								onClick={() => setQuestion(turn.question)}
							>
								{turn.question} → {turn.result.text}
							</button>
						))}
					</CardContent>
				</Card>
			) : null}
			{result ? (
				<Card>
					<CardHeader>
						<CardTitle>{result.refused ? "Refus" : "Réponse"}</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						{result.refused ? (
							<div className="space-y-2 text-sm text-muted-foreground">
								<p>Motif : {result.reason ?? "refus"}</p>
								<p>
									Métriques signées :{" "}
									{signedMetrics.length > 0
										? signedMetrics
												.map((item) => metricTitle(item.name, item.label))
												.join(", ")
										: "aucune"}
								</p>
							</div>
						) : null}
						<p>{frenchAnswer(result.text, result.metric)}</p>
						{result.value && result.citations?.[0] && !result.refused ? (
							<MetricFigure
								value={result.value}
								citation={result.citations[0].version}
								unit={
									signedMetrics.find((item) => item.name === result.metric)
										?.unit
								}
							/>
						) : null}
						{result.refused ? null : (
							<>
								<div className="flex flex-wrap gap-3 text-sm">
									{reportPeriod ? (
										<Link
											href={
												reportPeriod === "all"
													? `/dashboard/reports?domain=${domain}`
													: `/dashboard/reports?from=${reportPeriod}&to=${reportPeriod}&domain=${domain}`
											}
											className="underline"
										>
											{reportPeriod === "all"
												? "Ouvrir le rapport"
												: `Ouvrir le rapport de ${reportPeriod}`}
										</Link>
									) : null}
									{dossier?.definition?.content_hash ? (
										<span className="text-muted-foreground">
											Empreinte signée{" "}
											{truncateHash(dossier.definition.content_hash, 16)}
										</span>
									) : null}
								</div>
								<ProofDossier
									dossier={dossier}
									period={result.period}
									citationVersion={result.citations?.[0]?.version}
								/>
							</>
						)}
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
