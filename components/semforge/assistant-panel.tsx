"use client";

import { useMemo, useState } from "react";

import Link from "@/components/routing/link";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useActiveDomain } from "@/hooks/use-active-domain";
import {
	formatParisDate,
	textValue,
	truncateHash,
} from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

const RECETTE_QUESTION = "What was MRR in March?";

const FALLBACK_QUESTIONS = [
	RECETTE_QUESTION,
	"What was MRR in October 2026?",
	"Quel est le MRR de mars 2025 ?",
	"What was ARR in March 2025?",
	"Why is MRR different from Stripe in March 2025?",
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

type MetricCatalog = Array<{ name: string; label: string; signed: boolean }>;

function isEnglishQuestion(question: string): boolean {
	return !/[àâéèêëîïôùûüç]|quel /i.test(question);
}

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
					<CardTitle className="text-base">Definition</CardTitle>
				</CardHeader>
				<CardContent className="space-y-1 text-sm">
					<p>Version {dossier?.definition?.version ?? "—"}</p>
					<p className="text-xs break-all text-muted-foreground">
						{dossier?.definition?.content_hash
							? truncateHash(dossier.definition.content_hash, 16)
							: "Signed definition loads with the first answer"}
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
					<CardTitle className="text-base">Controls</CardTitle>
				</CardHeader>
				<CardContent className="space-y-1 text-sm">
					<p>Period {dossier?.controls?.period ?? period ?? "—"}</p>
					<p>Join {dossier?.controls?.join ?? "—"}</p>
					<p>Nulls {dossier?.controls?.nulls ?? "—"}</p>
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
						As of {formatParisDate(citation?.data_as_of)}
					</p>
					<p className="text-muted-foreground">
						Quality {citation?.quality ?? "—"}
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
	const questions = useMemo(() => {
		const fromPack = packSuggestions ?? [];
		const merged = [RECETTE_QUESTION, ...fromPack, ...FALLBACK_QUESTIONS];
		return [...new Set(merged)].filter(isEnglishQuestion);
	}, [packSuggestions]);
	const frenchFallback = FALLBACK_QUESTIONS.filter(
		(question) => !isEnglishQuestion(question),
	);
	const signedMetrics = (
		(metrics.data as MetricCatalog | undefined) ?? []
	).filter((item) => item.signed);
	const [question, setQuestion] = useState(RECETTE_QUESTION);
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
				March = March 2026 in this series. The assistant cites a signed figure
				and never invents an amount.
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
			{frenchFallback.length > 0 ? (
				<p className="text-xs text-muted-foreground">
					Also available: {frenchFallback.join(" · ")}
				</p>
			) : null}
			<div className="flex gap-2">
				<Input value={question} onChange={(e) => setQuestion(e.target.value)} />
				<Button
					onClick={() => ask.mutate({ question })}
					disabled={ask.isPending}
				>
					Ask
				</Button>
			</div>
			{ask.isError ? (
				<Card>
					<CardContent className="space-y-2 pt-6 text-sm">
						<p>The assistant could not answer.</p>
						<p className="text-muted-foreground">
							Retry the same question, or open Reports for the signed month.
						</p>
					</CardContent>
				</Card>
			) : null}
			{history.length === 0 ? (
				<Card>
					<CardHeader>
						<CardTitle>Proof dossier</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						<p className="text-muted-foreground">
							Each answer opens a dossier: signed definition, calculation
							controls, and the citation of the figure.
						</p>
						<ProofDossier dossier={pendingDossier} />
					</CardContent>
				</Card>
			) : null}
			{history.length > 1 ? (
				<Card>
					<CardHeader>
						<CardTitle>History</CardTitle>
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
						<CardTitle>{result.refused ? "Refused" : "Answer"}</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						{result.refused ? (
							<div className="space-y-2 text-sm text-muted-foreground">
								<p>Reason: {result.reason ?? "refused"}</p>
								<p>
									Signed metrics:{" "}
									{signedMetrics.length > 0
										? signedMetrics
												.map((item) => item.label || item.name)
												.join(", ")
										: "MRR, ARR, Paying accounts"}
								</p>
							</div>
						) : null}
						<p>{result.text}</p>
						{result.value && result.citations?.[0] && !result.refused ? (
							<MetricFigure
								value={result.value}
								citation={result.citations[0].version}
								unit={result.metric === "paying_accounts" ? undefined : "EUR"}
							/>
						) : null}
						{result.refused ? null : (
							<>
								<div className="flex flex-wrap gap-3 text-sm">
									{reportPeriod ? (
										<Link
											href={`/dashboard/reports?from=${reportPeriod}&to=${reportPeriod}`}
											className="underline"
										>
											Open report for {reportPeriod}
										</Link>
									) : null}
									{dossier?.definition?.content_hash ? (
										<span className="text-muted-foreground">
											Signed hash{" "}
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
