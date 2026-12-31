"use client";

import Link from "@/components/routing/link";
import { BronzeLoadCard } from "@/components/semforge/bronze-load-card";
import { DomainsPanel } from "@/components/semforge/domains-panel";
import { OntologyKnowledgePanel } from "@/components/semforge/ontology-knowledge-panel";
import { OntologyPanel } from "@/components/semforge/ontology-panel";
import { RetainDomainPanel } from "@/components/semforge/retain-domain-panel";
import {
	SETUP_STEPS,
	SetupRail,
	type SetupStep,
	setupHref,
} from "@/components/semforge/setup-rail";
import { SourcesPanel } from "@/components/semforge/sources-panel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	useActiveDomain,
	useDomainRows,
	useSetActiveDomain,
} from "@/hooks/use-active-domain";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { useSetupProgress } from "@/hooks/use-setup-progress";
import { domainTitle, hrefWithDomain } from "@/lib/semforge/domain";

export { SETUP_STEPS, type SetupStep };

const STEP_COPY: Record<SetupStep, { title: string; lead: string }> = {
	sources: {
		title: "Brancher une source",
		lead: "Enregistrez la connexion, puis choisissez les streams. Semforge lit le catalogue. Les lignes restent dans votre base jusqu’à l’étape Lier.",
	},
	ontology: {
		title: "Lire ce que Discovery propose",
		lead: "L’ontologie nomme les domaines présents dans vos sources. Relisez les concepts, puis passez à Domaine pour en retenir un.",
	},
	pack: {
		title: "Retenir un domaine",
		lead: "Choisissez un candidat. Semforge écrit le modèle de ce tenant. Rien n’est publié.",
	},
	bind: {
		title: "Lier les streams, puis charger Bronze",
		lead: "Chaque entrée du modèle doit pointer vers un stream. Ensuite seulement, chargez la copie figée que dbt lira.",
	},
	build: {
		title: "Construire le brouillon",
		lead: "Ouvrez l’atelier et lancez la construction. Le lot reste privé jusqu’à la signature.",
	},
	check: {
		title: "Vérifier le brouillon",
		lead: "Comparez le brouillon au live, relisez les identités ouvertes, puis passez à Signer.",
	},
	sign: {
		title: "Signer et publier",
		lead: "Un owner ou un admin fige la définition. Les lectures citent ensuite cette version.",
	},
};

export function SetupPanel({
	initialStep,
	initialPack,
}: {
	initialStep?: SetupStep;
	initialPack?: string;
}) {
	const progress = useSetupProgress();
	const router = useProgressRouter();
	const setDomain = useSetActiveDomain();
	const domain = useActiveDomain();
	const domainRows = useDomainRows();
	const step = initialStep ?? "sources";
	const copy = STEP_COPY[step];

	const goTo = (next: SetupStep, pack?: string, nextDomain?: string) => {
		router.push(setupHref(next, pack, nextDomain ?? progress.domain));
	};

	if (progress.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	if (progress.isError) {
		return (
			<p className="text-sm text-muted-foreground">
				Le parcours n’a pas pu charger l’espace. Réessayez, puis ouvrez Sources.
			</p>
		);
	}

	if (!progress.context.data?.canIntegrate) {
		return <DomainsPanel section="reader" />;
	}

	const stepIndex = SETUP_STEPS.findIndex((item) => item.id === step);
	const nextStep = SETUP_STEPS[stepIndex + 1];
	const previousStep = SETUP_STEPS[stepIndex - 1];
	const canAdvance = progress.canLeave[step];
	const buildHref = hrefWithDomain("/dashboard/build", progress.domain);
	const domainOptions =
		domainRows.length > 0
			? domainRows
					.map((row) => row.domain)
					.filter((item): item is string => Boolean(item))
			: [domain];

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="space-y-1">
					<p className="text-xs text-muted-foreground">
						Étape {stepIndex + 1} sur {SETUP_STEPS.length}
					</p>
					<h1 className="text-lg font-bold sm:text-xl">{copy.title}</h1>
					<p className="max-w-2xl text-sm text-muted-foreground">{copy.lead}</p>
				</div>
				<div className="space-y-1">
					<label
						className="text-xs text-muted-foreground"
						htmlFor="setup-domain"
					>
						Domaine en cours
					</label>
					<select
						id="setup-domain"
						className="block h-8 rounded-md border border-border bg-background px-2 text-sm"
						value={domain}
						onChange={(event) => setDomain(event.target.value)}
					>
						{domainOptions.map((item) => (
							<option key={item} value={item}>
								{domainTitle(item, "fr")}
							</option>
						))}
					</select>
					<p className="max-w-56 text-xs text-muted-foreground">
						Ce sélecteur change le domaine déjà retenu.{" "}
						<Link
							href={setupHref("pack", undefined, domain)}
							className="underline"
						>
							Retenir un nouveau domaine
						</Link>
					</p>
				</div>
			</div>
			{progress.signed ? (
				<p className="text-sm text-muted-foreground">
					Version signée {progress.signed.version}. Un nouveau brouillon reste
					privé jusqu’à la prochaine signature.
				</p>
			) : null}
			<SetupRail
				step={step}
				doneByStep={progress.doneByStep}
				canLeave={progress.canLeave}
				onSelect={(next) => goTo(next, initialPack)}
			/>
			{step === "sources" ? <SourcesPanel /> : null}
			{step === "ontology" ? (
				<Tabs defaultValue="knowledge">
					<TabsList>
						<TabsTrigger value="knowledge">Connaissance</TabsTrigger>
						<TabsTrigger value="mapping">Mapping</TabsTrigger>
					</TabsList>
					<TabsContent value="knowledge">
						<OntologyKnowledgePanel />
					</TabsContent>
					<TabsContent value="mapping">
						<OntologyPanel
							onActivate={(nextDomain) => {
								setDomain(nextDomain);
								goTo("pack", nextDomain, nextDomain);
							}}
						/>
					</TabsContent>
				</Tabs>
			) : null}
			{step === "pack" ? (
				<RetainDomainPanel
					onRetained={(nextDomain) => {
						setDomain(nextDomain);
						goTo("bind", undefined, nextDomain);
					}}
				/>
			) : null}
			{step === "bind" ? (
				<div className="space-y-4">
					<DomainsPanel section="bind" />
					<BronzeLoadCard />
				</div>
			) : null}
			{step === "build" ? (
				<Card>
					<CardContent className="space-y-3 pt-6 text-sm">
						{progress.loadedSource ? null : <BronzeLoadCard />}
						<p>
							{progress.goldDraft
								? "Un lot Gold brouillon est prêt. Ouvrez l’atelier pour inspecter les modèles, ou passez à Vérifier."
								: progress.loadedSource
									? "Liez les streams, puis ouvrez l’atelier et construisez le brouillon. Rien n’est publié."
									: "Chargez Bronze, puis ouvrez l’atelier et construisez le brouillon. Rien n’est publié."}
						</p>
						<div className="flex flex-wrap gap-2">
							<Button onClick={() => router.push(buildHref)}>
								Ouvrir l’atelier
							</Button>
							<Button
								variant="outline"
								disabled={!progress.goldDraft}
								onClick={() => goTo("check")}
							>
								Vérifier le brouillon
							</Button>
						</div>
					</CardContent>
				</Card>
			) : null}
			{step === "check" ? (
				<div className="space-y-3">
					<DomainsPanel section="check" />
					<p className="text-sm text-muted-foreground">
						Le brouillon Ossie de ce domaine expose d’abord des métriques
						génériques. Une formule métier n’entre au catalogue qu’après
						relecture. Le live ne bouge pas.
					</p>
				</div>
			) : null}
			{step === "sign" ? <DomainsPanel section="sign" /> : null}
			{!canAdvance && progress.blockedReason[step] ? (
				<p className="text-sm text-muted-foreground">
					{progress.blockedReason[step]}
				</p>
			) : null}
			{step === "check" && progress.identity.isError ? (
				<p className="text-sm text-muted-foreground">
					Les identités n’ont pas pu être chargées. Vérifier reste ouvert
					jusqu’à leur lecture.
				</p>
			) : null}
			{step === "check" && progress.unresolvedCount > 0 ? (
				<p className="text-sm text-muted-foreground">
					{progress.unresolvedCount}{" "}
					{progress.unresolvedCount === 1
						? "identité encore ouverte"
						: "identités encore ouvertes"}
					. Vérifier reste ouvert jusqu’à leur résolution.
				</p>
			) : null}
			<div className="flex justify-between">
				<Button
					variant="outline"
					disabled={!previousStep}
					onClick={() => {
						if (previousStep) goTo(previousStep.id, initialPack);
					}}
				>
					Étape précédente
				</Button>
				<Button
					disabled={!nextStep || !canAdvance}
					onClick={() => {
						if (nextStep && canAdvance) goTo(nextStep.id, initialPack);
					}}
				>
					{nextStep ? `Suivant : ${nextStep.label}` : "Dernière étape"}
				</Button>
			</div>
			{step === "build" ? (
				<p className="text-sm text-muted-foreground">
					L’atelier reste plein écran.{" "}
					<Link href={buildHref} className="underline">
						Ouvrir l’atelier
					</Link>
					, puis revenez ici pour vérifier.
				</p>
			) : null}
		</div>
	);
}
