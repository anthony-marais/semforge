"use client";

import { AtelierPanel } from "@/components/semforge/atelier-panel";
import { CatalogPanel } from "@/components/semforge/catalog-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProgressRouter } from "@/hooks/use-progress-router";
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
	const router = useProgressRouter();
	const tab = initialTab ?? "models";

	const openSql = (node: string) => {
		router.push(`/dashboard/build?tab=sql&node=${encodeURIComponent(node)}`);
	};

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
					Signed metrics and the Gold schema. Draft models stay with the
					integrator.
				</p>
				<CatalogPanel section="all" />
			</div>
		);
	}

	const changeTab = (value: string | number | null) => {
		const next =
			typeof value === "string" && BUILD_TABS.includes(value as BuildTab)
				? (value as BuildTab)
				: "models";
		router.push(`/dashboard/build?tab=${next}`);
	};

	return (
		<div className="space-y-4">
			<CatalogPanel section="metrics" />
			<Tabs value={tab} onValueChange={changeTab}>
				<TabsList>
					<TabsTrigger value="models">Models</TabsTrigger>
					<TabsTrigger value="dag">DAG</TabsTrigger>
					<TabsTrigger value="sql">SQL</TabsTrigger>
					<TabsTrigger value="gold">Gold</TabsTrigger>
				</TabsList>
				<TabsContent value="models">
					<AtelierPanel view="models" onOpenSql={openSql} />
				</TabsContent>
				<TabsContent value="dag">
					<AtelierPanel view="dag" onOpenSql={openSql} />
				</TabsContent>
				<TabsContent value="sql">
					<AtelierPanel
						view="sql"
						initialNode={initialNode}
						onOpenSql={openSql}
					/>
				</TabsContent>
				<TabsContent value="gold">
					<CatalogPanel section="gold" />
				</TabsContent>
			</Tabs>
		</div>
	);
}
