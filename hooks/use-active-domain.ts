"use client";

import { trpc } from "@/trpc/client";

export function useActiveDomain(): string {
	const domains = trpc.semforge.domains.useQuery(undefined, { retry: false });
	const rows =
		(domains.data as
			| Array<{
					domain?: string;
					state?: string;
					signed_version?: number | null;
			  }>
			| undefined) ?? [];
	const active = rows.find((row) => row.state === "active")?.domain;
	const signed = rows.find((row) => row.signed_version)?.domain;
	return active ?? signed ?? rows[0]?.domain ?? "saas_revenue";
}
