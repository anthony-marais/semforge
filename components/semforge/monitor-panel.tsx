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

const STATUS_LABELS: Record<string, string> = {
	all: "Tous",
	queued: "En file",
	running: "En cours",
	succeeded: "Réussi",
	failed: "Échec",
	cancelled: "Annulé",
};

const KIND_LABELS: Record<string, string> = {
	all: "Tous",
	load: "Chargement",
	build: "Construction",
	refresh: "Actualisation",
};

function testLabel(code?: string | null): string {
	if (!code) return "Non testé";
	if (code === "ok") return "Réussi";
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
			toast.success("Exécution relancée.");
		},
		onError: (error) => toast.error(error.message),
	});
	const schedule = trpc.semforge.schedule.useMutation({
		onSuccess: () => {
			setScheduleEnabled(true);
			toast.success("Planification quotidienne réglée à 06:00 Europe/Paris.");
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
					<p>La fraîcheur n’a pas pu être chargée.</p>
					<p className="text-muted-foreground">
						Le plan de données est peut-être indisponible. Ouvrez Sources après
						son retour.
					</p>
					<Link
						href={`/dashboard/setup?step=sources&domain=${domain}`}
						className="underline"
					>
						Ouvrir Sources
					</Link>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			{canIntegrate ? (
				<Card>
					<CardHeader>
						<CardTitle>Exécutions</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{lastFailed ? (
							<p className="rounded-md border border-border p-3 text-sm">
								Dernière exécution en échec :{" "}
								{KIND_LABELS[lastFailed.kind] ?? lastFailed.kind} ·{" "}
								{lastFailed.id}
								{lastFailed.error_code ? ` · ${lastFailed.error_code}` : ""}
							</p>
						) : null}
						<div className="flex flex-wrap gap-3">
							<label className="space-y-1 text-sm" htmlFor="run-status">
								<span>Statut</span>
								<select
									id="run-status"
									className="ml-2 rounded-md border border-border bg-background px-2 py-1"
									value={statusFilter}
									onChange={(event) => setStatusFilter(event.target.value)}
								>
									{STATUSES.map((item) => (
										<option key={item} value={item}>
											{STATUS_LABELS[item] ?? item}
										</option>
									))}
								</select>
							</label>
							<label className="space-y-1 text-sm" htmlFor="run-kind">
								<span>Type</span>
								<select
									id="run-kind"
									className="ml-2 rounded-md border border-border bg-background px-2 py-1"
									value={kindFilter}
									onChange={(event) => setKindFilter(event.target.value)}
								>
									{KINDS.map((item) => (
										<option key={item} value={item}>
											{KIND_LABELS[item] ?? item}
										</option>
									))}
								</select>
							</label>
						</div>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Type</TableHead>
									<TableHead>Statut</TableHead>
									<TableHead>Quand</TableHead>
									<TableHead>Erreur</TableHead>
									<TableHead />
								</TableRow>
							</TableHeader>
							<TableBody>
								{filteredRuns.map((run) => (
									<TableRow key={run.id}>
										<TableCell>{KIND_LABELS[run.kind] ?? run.kind}</TableCell>
										<TableCell>
											{STATUS_LABELS[run.status] ?? run.status}
										</TableCell>
										<TableCell>
											{run.created_at ? formatParisDate(run.created_at) : "—"}
										</TableCell>
										<TableCell>{run.error_code ?? "—"}</TableCell>
										<TableCell>
											<div className="flex flex-wrap gap-2">
												<Button
													size="sm"
													variant="outline"
													onClick={() => setRunId(run.id)}
												>
													Journaux
												</Button>
												{run.status === "failed" ||
												run.status === "cancelled" ? (
													<Button
														size="sm"
														variant="outline"
														onClick={() => retry.mutate({ id: run.id })}
													>
														Relancer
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
								Aucune exécution ne correspond à ces filtres.
							</p>
						) : null}
						{runId ? (
							<div className="rounded-md border border-border p-3 text-xs">
								<p className="mb-2 text-sm font-medium">Journaux · {runId}</p>
								{logLines.length === 0 ? (
									<p className="text-muted-foreground">Pas encore de lignes.</p>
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
					Les lecteurs voient l’accueil, les rapports et l’assistant. L’activité
					reste chez les intégrateurs.
				</p>
			)}
			<Card>
				<CardHeader>
					<CardTitle>Fraîcheur</CardTitle>
				</CardHeader>
				<CardContent>
					{connectionRows.length === 0 ? (
						<p className="text-sm text-muted-foreground">
							Aucune connexion. Connectez une source dans le parcours.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Connexion</TableHead>
									<TableHead>Connecteur</TableHead>
									<TableHead>Dernier test</TableHead>
									<TableHead>Dernier chargement</TableHead>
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
						<CardTitle>Planification</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							{scheduleEnabled
								? "L’extraction et la reconstruction quotidiennes à 06:00 Europe/Paris sont activées."
								: "L’extraction et la reconstruction quotidiennes à 06:00 Europe/Paris sont désactivées."}
						</p>
						<p className="text-muted-foreground">
							Le owner et l’admin peuvent l’activer. La publication exige
							toujours une signature dans le{" "}
							<Link href="/dashboard/setup?step=sign" className="underline">
								parcours
							</Link>
							.
						</p>
						<Button
							onClick={() => schedule.mutate({ domain, cadence: "daily" })}
							disabled={schedule.isPending || scheduleEnabled}
						>
							{scheduleEnabled
								? "Quotidien 06:00 activé"
								: "Activer le quotidien 06:00"}
						</Button>
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
