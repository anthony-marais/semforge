"use client";

import { lazy, Suspense } from "react";

import { CenteredSpinner } from "@/components/ui/custom/centered-spinner";
import { useHasHydrated } from "@/hooks/use-has-hydrated";

const DashboardCharts = lazy(() => import("./dashboard-demo-charts"));

export function DashboardDemo() {
	const mounted = useHasHydrated();

	const fallback = (
		<div className="flex flex-1 flex-col items-center justify-center py-24">
			<CenteredSpinner size="large" />
		</div>
	);

	if (!mounted) return fallback;

	return (
		<Suspense fallback={fallback}>
			<DashboardCharts />
		</Suspense>
	);
}
