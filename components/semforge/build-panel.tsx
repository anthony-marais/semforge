"use client";

import Link from "@/components/routing/link";
import { BronzeLoadCard } from "@/components/semforge/bronze-load-card";
import { CatalogPanel } from "@/components/semforge/catalog-panel";
import { MedallionWorkbench } from "@/components/semforge/medallion-workbench";
import { SetupRail, setupHref } from "@/components/semforge/setup-rail";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { useSetupProgress } from "@/hooks/use-setup-progress";
import { trpc } from "@/trpc/client";

const BUILD_TABS = ["models", "dag", "sql", "gold"] as const;
export type BuildTab = (typeof BUILD_TABS)[number];

export function BuildPanel({
	initialTab,
	initialNode,
}: {
	initialTab?: BuildTab;
	initialNode?: string;
}) {
	const context = trpc.semforge.context.useQuery();
	const progress = useSetupProgress();
	const router = useProgressRouter();

	if (context.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-10 w-64" />
				<Skeleton className="h-48" />
			</div>
		);
	}

	if (!context.data?.canIntegrate) {
		return (
			<div className="space-y-4">
				<p className="text-sm text-muted-foreground">
					Métriques signées et schéma Gold. Les modèles brouillon restent chez
					l’intégrateur.
				</p>
				<CatalogPanel section="all" />
			</div>
		);
	}

	const initialPane =
		initialTab === "gold" ? "gold" : initialTab === "sql" ? "draft" : "preview";
	const checkHref = setupHref("check", undefined, progress.domain);
	const bindHref = setupHref("bind", undefined, progress.domain);

	return (
		<div className="space-y-4">
			<SetupRail
				step="build"
				doneByStep={progress.doneByStep}
				canLeave={progress.canLeave}
				onSelect={(next) =>
					router.push(setupHref(next, undefined, progress.domain))
				}
			/>
			<p className="text-sm text-muted-foreground">
				Atelier dbt graphique du médaillon brouillon. Sélectionnez un nœud,
				inspectez le SQL, puis construisez. Rien n’est publié sans signature.
			</p>
			{!progress.hasDraft && !progress.signed ? (
				<p className="text-sm text-muted-foreground">
					Liez les streams, puis construisez.{" "}
					<Link href={bindHref} className="underline">
						Retour à Lier
					</Link>
				</p>
			) : null}
			{progress.hasDraft && !progress.loadedSource ? <BronzeLoadCard /> : null}
			<MedallionWorkbench initialNode={initialNode} initialPane={initialPane} />
			<div className="flex justify-end">
				<Button
					disabled={!progress.goldDraft}
					onClick={() => router.push(checkHref)}
				>
					Vérifier le brouillon
				</Button>
			</div>
		</div>
	);
}
