"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatParisDate } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type Plane = {
	id: string;
	slug: string;
	baseUrl: string;
	placement: string;
	organizations?: Array<{
		id: string;
		name: string;
		tenantId: string | null;
		tenantStatus: string | null;
	}>;
};

type Audit = {
	id: string;
	action: string;
	organizationId: string | null;
	actorId: string | null;
	createdAt: string | Date;
};

type UsageRow = {
	day: string;
	runs: number;
	queries: number;
	assistant_questions: number;
};

export function PlanesPanel() {
	const utils = trpc.useUtils();
	const planes = trpc.admin.plane.list.useQuery();
	const audit = trpc.admin.plane.audit.useQuery();
	const auditCsv = trpc.admin.plane.auditCsv.useQuery();
	const planeRows = (planes.data as Plane[] | undefined) ?? [];
	const auditRows = (audit.data as Audit[] | undefined) ?? [];
	const tenants = planeRows.flatMap((plane) =>
		(plane.organizations ?? [])
			.filter((org) => org.tenantId)
			.map((org) => ({
				tenantId: org.tenantId as string,
				name: org.name,
			})),
	);
	const [tenantId, setTenantId] = useState("");
	const selectedTenant = tenantId || tenants[0]?.tenantId || "";
	const [issuedToken, setIssuedToken] = useState<string | null>(null);
	const usage = trpc.admin.plane.usage.useQuery(
		{ tenantId: selectedTenant },
		{ enabled: Boolean(selectedTenant), retry: false },
	);
	const supportToken = trpc.admin.plane.supportToken.useMutation({
		onSuccess: async (payload) => {
			setIssuedToken(payload.token);
			try {
				await navigator.clipboard.writeText(payload.token);
				toast.success("Support token copied. It is shown once.");
			} catch {
				toast.success("Support token issued. It is shown once.");
			}
			await Promise.all([
				utils.admin.plane.audit.invalidate(),
				utils.admin.plane.auditCsv.invalidate(),
			]);
		},
		onError: (error) => toast.error(error.message),
	});
	const usageRows = (usage.data as UsageRow[] | undefined) ?? [];

	const downloadAudit = () => {
		const csv = auditCsv.data?.csv;
		if (!csv) return;
		const blob = new Blob([csv], { type: "text/csv" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "semforge-audit.csv";
		link.click();
		URL.revokeObjectURL(url);
	};

	return (
		<div className="space-y-6">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Slug</TableHead>
						<TableHead>Placement</TableHead>
						<TableHead>URL</TableHead>
						<TableHead>Organizations</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{planeRows.map((plane) => (
						<TableRow key={plane.id}>
							<TableCell>{plane.slug}</TableCell>
							<TableCell>{plane.placement}</TableCell>
							<TableCell>{plane.baseUrl}</TableCell>
							<TableCell>
								{(plane.organizations ?? [])
									.map(
										(org) =>
											`${org.name} · ${org.tenantId ?? "—"} · ${org.tenantStatus ?? "—"}`,
									)
									.join(" · ") || "—"}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<div className="flex flex-wrap items-end gap-3">
				<label className="space-y-1 text-sm" htmlFor="usage-tenant">
					<span>Tenant usage</span>
					<select
						id="usage-tenant"
						className="block rounded-md border border-border bg-background px-2 py-1"
						value={selectedTenant}
						onChange={(event) => setTenantId(event.target.value)}
					>
						{tenants.map((tenant) => (
							<option key={tenant.tenantId} value={tenant.tenantId}>
								{tenant.name} · {tenant.tenantId}
							</option>
						))}
					</select>
				</label>
				<Button
					variant="outline"
					disabled={!selectedTenant || supportToken.isPending}
					onClick={() => supportToken.mutate({ tenantId: selectedTenant })}
				>
					Mint support token
				</Button>
				<Button variant="outline" onClick={downloadAudit}>
					Export audit CSV
				</Button>
			</div>
			{issuedToken ? (
				<p className="font-mono text-xs break-all">{issuedToken}</p>
			) : null}
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Day</TableHead>
						<TableHead>Runs</TableHead>
						<TableHead>Queries</TableHead>
						<TableHead>Assistant</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{usageRows.map((row) => (
						<TableRow key={String(row.day)}>
							<TableCell>{String(row.day).slice(0, 10)}</TableCell>
							<TableCell>{row.runs ?? 0}</TableCell>
							<TableCell>{row.queries ?? 0}</TableCell>
							<TableCell>{row.assistant_questions ?? 0}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>When</TableHead>
						<TableHead>Action</TableHead>
						<TableHead>Organization</TableHead>
						<TableHead>Actor</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{auditRows.map((event) => (
						<TableRow key={event.id}>
							<TableCell>
								{formatParisDate(
									typeof event.createdAt === "string"
										? event.createdAt
										: event.createdAt.toISOString(),
								)}
							</TableCell>
							<TableCell>{event.action}</TableCell>
							<TableCell>{event.organizationId ?? "—"}</TableCell>
							<TableCell>{event.actorId ?? "—"}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
