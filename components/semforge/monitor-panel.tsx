"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import Link from "@/components/routing/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { useActiveDomain } from "@/hooks/use-active-domain";
import { formatParisDate } from "@/lib/semforge/months";
import { trpc } from "@/trpc/client";

type Connection = {
	id: string;
	name: string;
	connector: string;
	last_test?: string | null;
	last_load_at?: string | null;
};

type Run = {
	id: string;
	kind: string;
	status: string;
	domain?: string | null;
	error_code?: string | null;
	created_at?: string | null;
	started_at?: string | null;
	finished_at?: string | null;
};

const STATUSES = [
	"all",
	"queued",
	"running",
	"succeeded",
	"failed",
	"cancelled",
];
const KINDS = ["all", "load", "build", "refresh"];

function runDuration(run: Run): string {
	if (!run.started_at || !run.finished_at) return "";
	const ms =
		new Date(run.finished_at).getTime() - new Date(run.started_at).getTime();
	if (!Number.isFinite(ms) || ms < 0) return "";
	return `${Math.round(ms / 1000)}s`;
}

function testLabel(code?: string | null): string {
	if (!code) return "not tested";
	return code;
}

export function MonitorPanel() {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const domain = useActiveDomain();
	const canIntegrate = Boolean(context.data?.canIntegrate);
	const connections = trpc.semforge.connections.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const runs = trpc.semforge.runs.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const retry = trpc.semforge.retryRun.useMutation({
		onSuccess: () => {
			void utils.semforge.runs.invalidate();
			toast.success("Run retried.");
		},
		onError: (error) => toast.error(error.message),
	});
	const schedule = trpc.semforge.schedule.useMutation({
		onSuccess: () => {
			setScheduleEnabled(true);
			toast.success("Daily schedule set to 06:00 Europe/Paris.");
		},
		onError: (error) => toast.error(error.message),
	});
	const [runId, setRunId] = useState<string | null>(null);
	const [statusFilter, setStatusFilter] = useState("all");
	const [kindFilter, setKindFilter] = useState("all");
	const [scheduleEnabled, setScheduleEnabled] = useState(false);
	const logs = trpc.semforge.runLogs.useQuery(
		{ id: runId ?? "" },
		{ enabled: Boolean(runId), retry: false },
	);
	const connectionRows = (connections.data as Connection[] | undefined) ?? [];
	const logLines = ((
		logs.data as
			| { lines?: Array<{ message?: string; at?: string }> }
			| undefined
	)?.lines ?? []) as Array<{ message?: string; at?: string }>;
	const filteredRuns = useMemo(() => {
		const rows = (runs.data as Run[] | undefined) ?? [];
		return rows.filter((run) => {
			if (statusFilter !== "all" && run.status !== statusFilter) return false;
			if (kindFilter !== "all" && run.kind !== kindFilter) return false;
			return true;
		});
	}, [runs.data, statusFilter, kindFilter]);
	const lastFailed = ((runs.data as Run[] | undefined) ?? []).find(
		(run) => run.status === "failed",
	);

	if (context.isPending || connections.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-28" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	if (connections.isError) {
		return (
			<Card>
				<CardContent className="space-y-2 pt-6 text-sm">
					<p>Freshness could not be loaded.</p>
					<p className="text-muted-foreground">
						The data plane may be unavailable. Open Setup Sources after it
						returns.
					</p>
					<Link href="/dashboard/setup?step=sources" className="underline">
						Open Sources
					</Link>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			<Card>
				<CardHeader>
					<CardTitle>Freshness</CardTitle>
				</CardHeader>
				<CardContent>
					{connectionRows.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							No connections yet. Connect a source in Setup.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Connection</TableHead>
									<TableHead>Connector</TableHead>
									<TableHead>Last test</TableHead>
									<TableHead>Last load</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{connectionRows.map((connection) => (
									<TableRow key={connection.id}>
										<TableCell>{connection.name}</TableCell>
										<TableCell>{connection.connector}</TableCell>
										<TableCell>{testLabel(connection.last_test)}</TableCell>
										<TableCell>
											{formatParisDate(connection.last_load_at)}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>
			{context.data?.canSign ? (
				<Card>
					<CardHeader>
						<CardTitle>Schedule</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							{scheduleEnabled
								? "Daily extract and rebuild at 06:00 Europe/Paris is enabled."
								: "Daily extract and rebuild at 06:00 Europe/Paris is disabled."}
						</p>
						<p className="text-muted-foreground">
							Owner and admin can enable it. Publishing still requires a
							signature in{" "}
							<Link href="/dashboard/setup?step=sign" className="underline">
								Setup
							</Link>
							.
						</p>
						<Button
							onClick={() => schedule.mutate({ domain, cadence: "daily" })}
							disabled={schedule.isPending || scheduleEnabled}
						>
							{scheduleEnabled ? "Daily 06:00 enabled" : "Enable daily 06:00"}
						</Button>
					</CardContent>
				</Card>
			) : null}
			{canIntegrate ? (
				<Card>
					<CardHeader>
						<CardTitle>Runs</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{lastFailed ? (
							<p className="rounded-md border border-border p-3 text-sm">
								Last failed run: {lastFailed.kind} · {lastFailed.id}
								{lastFailed.error_code ? ` · ${lastFailed.error_code}` : ""}
							</p>
						) : null}
						<div className="flex flex-wrap gap-3">
							<label className="space-y-1 text-sm" htmlFor="run-status">
								<span>Status</span>
								<select
									id="run-status"
									className="ml-2 rounded-md border border-border bg-background px-2 py-1"
									value={statusFilter}
									onChange={(event) => setStatusFilter(event.target.value)}
								>
									{STATUSES.map((item) => (
										<option key={item} value={item}>
											{item}
										</option>
									))}
								</select>
							</label>
							<label className="space-y-1 text-sm" htmlFor="run-kind">
								<span>Kind</span>
								<select
									id="run-kind"
									className="ml-2 rounded-md border border-border bg-background px-2 py-1"
									value={kindFilter}
									onChange={(event) => setKindFilter(event.target.value)}
								>
									{KINDS.map((item) => (
										<option key={item} value={item}>
											{item}
										</option>
									))}
								</select>
							</label>
						</div>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Kind</TableHead>
									<TableHead>Status</TableHead>
									<TableHead>When</TableHead>
									<TableHead>Duration</TableHead>
									<TableHead>Error</TableHead>
									<TableHead />
								</TableRow>
							</TableHeader>
							<TableBody>
								{filteredRuns.map((run) => (
									<TableRow key={run.id}>
										<TableCell>{run.kind}</TableCell>
										<TableCell>{run.status}</TableCell>
										<TableCell>
											{run.created_at ? formatParisDate(run.created_at) : "—"}
										</TableCell>
										<TableCell>{runDuration(run) || "—"}</TableCell>
										<TableCell>{run.error_code ?? "—"}</TableCell>
										<TableCell>
											<div className="flex gap-2">
												<Button
													size="sm"
													variant="outline"
													onClick={() => setRunId(run.id)}
												>
													Logs
												</Button>
												{run.status === "failed" ||
												run.status === "cancelled" ? (
													<Button
														size="sm"
														variant="outline"
														onClick={() => retry.mutate({ id: run.id })}
													>
														Retry
													</Button>
												) : null}
											</div>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						{filteredRuns.length === 0 ? (
							<p className="text-sm text-muted-foreground">
								No runs match these filters.
							</p>
						) : null}
						{runId ? (
							<div className="rounded-md border border-border p-3 text-xs">
								<p className="mb-2 text-sm font-medium">Logs · {runId}</p>
								{logLines.length === 0 ? (
									<p className="text-muted-foreground">No log lines yet.</p>
								) : (
									logLines.map((line, index) => (
										<p key={index}>
											{line.at ? `${formatParisDate(line.at)} · ` : ""}
											{line.message}
										</p>
									))
								)}
							</div>
						) : null}
					</CardContent>
				</Card>
			) : (
				<p className="text-sm text-muted-foreground">
					Readers see signed Revenue, Reports, and Assistant. Activity stays
					with integrators.
				</p>
			)}
		</div>
	);
}
