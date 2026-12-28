import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { ReportsPanel } from "@/components/semforge/reports-panel";

const printSearchSchema = z.object({
	from: z.string().optional(),
	to: z.string().optional(),
	domain: z.string().optional(),
});

export const Route = createFileRoute("/dashboard/reports/print")({
	validateSearch: printSearchSchema,
	head: () => ({ meta: [{ title: "Imprimer le rapport" }] }),
	component: () => {
		const search = Route.useSearch();
		return (
			<div className="p-6">
				<ReportsPanel
					initialFrom={search.from}
					initialTo={search.to}
					printMode
				/>
			</div>
		);
	},
});
