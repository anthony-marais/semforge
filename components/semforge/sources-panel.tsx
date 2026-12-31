"use client";

import NiceModal from "@ebay/nice-modal-react";
import { MoreHorizontalIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import {
	ConnectorMark,
	FAMILY_LABELS,
	connectorMark,
} from "@/components/semforge/connector-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { formatParisDate, textValue } from "@/lib/semforge/months";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

type Connector = {
	id: string;
	label: string;
	config_schema?: {
		required?: string[];
		properties?: Record<
			string,
			{ type?: string; default?: unknown; items?: { type?: string } }
		>;
	};
	secret_fields?: string[];
	family?: string;
};

const FILE_CONNECTORS = new Set(["csv", "documents", "excel", "parquet"]);
const HIDDEN_FILE_FIELDS = new Set(["filename"]);

const FIELD_LABELS: Record<string, string> = {
	host: "Hôte",
	port: "Port",
	database: "Base",
	user: "Utilisateur",
	sslmode: "Mode SSL",
	schemas: "Schémas",
	password: "Mot de passe",
	account_label: "Libellé du compte",
	api_base: "URL de base de l’API",
	api_key: "Clé API",
	access_token: "Jeton d’accès",
	filename: "Nom du fichier",
	stream: "Nom du stream",
	endpoint: "Point d’accès",
	region: "Région",
	bucket: "Bucket",
	prefix: "Préfixe",
	access_key: "Clé d’accès",
	secret_key: "Clé secrète",
	url: "URL JDBC",
	base_url: "URL de base",
	openapi_url: "URL OpenAPI",
	streams: "Streams",
	token: "Jeton Bearer",
};

type Stream = {
	stream: string;
	excluded?: boolean;
	suggested_selected?: boolean;
	selected?: boolean;
	columns?: Array<{ name: string; type?: string }>;
	sensitive_columns?: string[];
	primary_key?: string[];
	foreign_keys?: Array<{
		column: string;
		ref_stream: string;
		ref_column: string;
	}>;
};

function streamKeyLines(stream: Stream): string[] {
	const lines: string[] = [];
	if ((stream.primary_key ?? []).length > 0) {
		lines.push(`Clé primaire : ${(stream.primary_key ?? []).join(", ")}`);
	}
	for (const fk of stream.foreign_keys ?? []) {
		lines.push(`${fk.column} → ${fk.ref_stream}.${fk.ref_column}`);
	}
	return lines;
}

type Connection = {
	id: string;
	name: string;
	connector: string;
	last_test?: string | null;
	last_load_at?: string | null;
	selected_stream_count?: number;
	streams?: Stream[];
};

type InstallStep = "connect" | "streams";

const SSL_MODES = [
	"disable",
	"allow",
	"prefer",
	"require",
	"verify-ca",
	"verify-full",
];

function defaultFor(property: { type?: string; default?: unknown }): string {
	if (property.default === undefined || property.default === null) return "";
	if (Array.isArray(property.default)) {
		return property.default.map((item) => textValue(item)).join(",");
	}
	return textValue(property.default);
}

function looksSensitive(name: string): boolean {
	const lower = name.toLowerCase();
	return lower.includes("email") || lower.includes("mail");
}

function displayPreviewValue(value: unknown): string {
	const text = textValue(value);
	if (/^[a-f0-9]{32,}$/i.test(text) || text.startsWith("sha256:")) {
		return "hashed";
	}
	return text;
}

function fieldLabel(key: string): string {
	return FIELD_LABELS[key] ?? key;
}

function testLabel(code: string | null | undefined): string {
	if (!code) return "Non testé";
	if (code === "ok") return "Test réussi";
	return "Test échoué";
}

function connectorLabel(id: string, catalog: Connector[]): string {
	return (
		catalog.find((item) => item.id === id)?.label ?? connectorMark(id).title
	);
}

export function SourcesPanel() {
	const context = trpc.semforge.context.useQuery();
	const utils = trpc.useUtils();
	const connectors = trpc.semforge.connectors.useQuery();
	const connections = trpc.semforge.connections.useQuery();
	const create = trpc.semforge.createConnection.useMutation({
		onSuccess: () => utils.semforge.connections.invalidate(),
	});
	const createUpload = trpc.semforge.createUpload.useMutation();
	const test = trpc.semforge.testConnection.useMutation({
		onSuccess: () => utils.semforge.connections.invalidate(),
	});
	const discover = trpc.semforge.discoverConnection.useMutation();
	const patch = trpc.semforge.patchConnection.useMutation();
	const remove = trpc.semforge.deleteConnection.useMutation({
		onSuccess: () => {
			void utils.semforge.connections.invalidate();
			toast.success("Connexion supprimée.");
		},
		onError: (error) => toast.error(error.message),
	});
	const rename = trpc.semforge.patchConnection.useMutation({
		onSuccess: () => {
			void utils.semforge.connections.invalidate();
			toast.success("Connexion renommée.");
		},
		onError: (error) => toast.error(error.message),
	});
	const catalog = useMemo(
		() => (connectors.data as Connector[] | undefined) ?? [],
		[connectors.data],
	);
	const [query, setQuery] = useState("");
	const [familyFilter, setFamilyFilter] = useState("all");
	const [installOpen, setInstallOpen] = useState(false);
	const [catalogOpen, setCatalogOpen] = useState(false);
	const [installStep, setInstallStep] = useState<InstallStep>("connect");
	const [connectorId, setConnectorId] = useState("");
	const selectedConnector = catalog.find((item) => item.id === connectorId);
	const [name, setName] = useState("");
	const [config, setConfig] = useState<Record<string, string>>({});
	const [secret, setSecret] = useState<Record<string, string>>({});
	const [csvFile, setCsvFile] = useState<File | null>(null);
	const [activeId, setActiveId] = useState<string | null>(null);
	const [streams, setStreams] = useState<Stream[]>([]);
	const [previewStream, setPreviewStream] = useState("");
	const [previewRows, setPreviewRows] = useState<
		Array<Record<string, unknown>>
	>([]);
	const [sensitivePick, setSensitivePick] = useState<Record<string, string>>(
		{},
	);
	const [renameId, setRenameId] = useState<string | null>(null);
	const [renameName, setRenameName] = useState("");
	const [installBusy, setInstallBusy] = useState(false);

	const properties = selectedConnector?.config_schema?.properties ?? {};
	const requiredFields = new Set(
		selectedConnector?.config_schema?.required ?? [],
	);

	const openInstall = (id: string, existingId?: string) => {
		const connector = catalog.find((item) => item.id === id);
		setConnectorId(id);
		setName("");
		const next: Record<string, string> = {};
		for (const [key, property] of Object.entries(
			connector?.config_schema?.properties ?? {},
		)) {
			next[key] = defaultFor(property);
		}
		setConfig(next);
		setSecret({});
		setCsvFile(null);
		setStreams([]);
		setPreviewRows([]);
		setPreviewStream("");
		setActiveId(existingId ?? null);
		setInstallStep(existingId ? "streams" : "connect");
		setCatalogOpen(false);
		setInstallOpen(true);
	};

	const parsedConfig = (() => {
		const out: Record<string, unknown> = {};
		for (const [key, property] of Object.entries(properties)) {
			const raw = config[key] ?? "";
			if (property.type === "integer") {
				out[key] = raw ? Number(raw) : property.default;
			} else if (property.type === "array") {
				out[key] = raw
					.split(",")
					.map((item) => item.trim())
					.filter(Boolean);
			} else if (raw) {
				out[key] = raw;
			}
		}
		return out;
	})();

	const filteredCatalog = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return catalog.filter((connector) => {
			const family = connector.family ?? connectorMark(connector.id).family;
			if (familyFilter !== "all" && family !== familyFilter) return false;
			if (!needle) return true;
			const haystack = [
				connector.id,
				connector.label,
				family,
				FAMILY_LABELS[family],
				connectorMark(connector.id).detail,
			]
				.join(" ")
				.toLowerCase();
			return haystack.includes(needle);
		});
	}, [catalog, familyFilter, query]);

	if (context.isPending || connections.isPending || connectors.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-24" />
				<Skeleton className="h-24" />
				<Skeleton className="h-24" />
			</div>
		);
	}
	if (!context.data?.canIntegrate) {
		return (
			<p className="text-sm text-muted-foreground">
				Les sources sont masquées pour les lecteurs.
			</p>
		);
	}

	const missingRequired = () => {
		if (!selectedConnector || !name.trim()) return true;
		if (FILE_CONNECTORS.has(selectedConnector.id) && !csvFile && !activeId) {
			return true;
		}
		for (const key of requiredFields) {
			if (HIDDEN_FILE_FIELDS.has(key)) continue;
			if (!(config[key] ?? "").trim()) return true;
		}
		for (const field of selectedConnector.secret_fields ?? []) {
			if (!activeId && !(secret[field] ?? "").trim()) return true;
		}
		return false;
	};

	const preview = async (id: string, stream: string) => {
		const rows = await utils.semforge.preview.fetch({ id, stream });
		setPreviewRows(
			((rows as { rows?: Array<Record<string, unknown>> }).rows ?? []) as Array<
				Record<string, unknown>
			>,
		);
		setPreviewStream(stream);
	};

	const discoverStreams = async (id: string) => {
		try {
			const discovered = (await discover.mutateAsync({ id })) as {
				streams?: Stream[];
			};
			const next = (discovered.streams ?? []).map((stream) => ({
				...stream,
				selected: stream.suggested_selected ?? !stream.excluded,
				sensitive_columns: (stream.columns ?? [])
					.map((column) => column.name)
					.filter(looksSensitive),
			}));
			setActiveId(id);
			setStreams(next);
			setInstallStep("streams");
			const firstSelected = next.find((item) => item.selected)?.stream ?? "";
			setPreviewStream(firstSelected);
			if (firstSelected) {
				try {
					await preview(id, firstSelected);
				} catch (error) {
					toast.error(
						error instanceof Error ? error.message : "L’aperçu a échoué",
					);
				}
			}
			if (next.length === 0) {
				toast.error("La découverte n’a renvoyé aucun stream.");
				return;
			}
			await utils.semforge.connections.invalidate();
			toast.success(
				"Streams découverts. Les tables de bruit restent décochées.",
			);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "La découverte a échoué",
			);
		}
	};

	const saveConnection = async () => {
		if (!selectedConnector || missingRequired()) return;
		setInstallBusy(true);
		let nextConfig = { ...parsedConfig };
		try {
			if (FILE_CONNECTORS.has(selectedConnector.id)) {
				if (!csvFile) return;
				const upload = await createUpload.mutateAsync({
					filename: csvFile.name,
					sizeBytes: csvFile.size,
				});
				const response = await fetch(upload.put_url, {
					method: "PUT",
					body: csvFile,
					headers: {
						"Content-Type":
							selectedConnector.id === "csv"
								? "text/csv"
								: "application/octet-stream",
					},
				});
				if (!response.ok) {
					toast.error("Le téléversement a échoué");
					return;
				}
				nextConfig = {
					...nextConfig,
					upload_id: upload.upload_id,
					filename: csvFile.name,
					stream:
						nextConfig.stream ||
						(selectedConnector.id === "csv"
							? "csv.data"
							: selectedConnector.id === "parquet"
								? "parquet.data"
								: selectedConnector.id === "documents"
									? "documents.body"
									: nextConfig.stream),
				};
			}
			const created = (await create.mutateAsync({
				connector: selectedConnector.id,
				name: name.trim(),
				config: nextConfig,
				secret: Object.keys(secret).length > 0 ? secret : undefined,
			})) as { id?: string };
			if (!created.id) {
				toast.error("L’enregistrement a échoué");
				return;
			}
			toast.success("Connexion enregistrée.");
			setActiveId(created.id);
			const result = await test.mutateAsync({ id: created.id });
			if ((result as { ok?: boolean }).ok) {
				toast.success("Test de connexion réussi.");
				await discoverStreams(created.id);
			} else {
				toast.error("Le test de connexion a échoué.");
			}
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "L’enregistrement a échoué",
			);
		} finally {
			setInstallBusy(false);
		}
	};

	const saveSelection = async () => {
		if (!activeId) return;
		await patch.mutateAsync({
			id: activeId,
			streams: streams.map((stream) => ({
				stream: stream.stream,
				selected: Boolean(stream.selected),
				mode: "full",
				sensitive_columns: stream.sensitive_columns ?? [],
			})),
		});
		await utils.semforge.connections.invalidate();
		toast.success("Sélection des streams enregistrée.");
	};

	const runTest = async (id: string) => {
		const result = await test.mutateAsync({ id });
		if ((result as { ok?: boolean }).ok) {
			toast.success("Test de connexion réussi.");
			return true;
		}
		toast.error("Le test de connexion a échoué.");
		return false;
	};

	const previewColumns = previewRows[0] ? Object.keys(previewRows[0]) : [];
	const connectionRows = (connections.data as Connection[] | undefined) ?? [];
	const renameTarget = connectionRows.find((item) => item.id === renameId);
	const activeConnection = connectionRows.find((item) => item.id === activeId);
	const selectedCount = streams.filter((stream) => stream.selected).length;
	const families = [
		"all",
		...new Set(
			catalog.map(
				(connector) => connector.family ?? connectorMark(connector.id).family,
			),
		),
	];

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-sm text-muted-foreground">
					{connectionRows.length === 0
						? "Aucune source pour l’instant."
						: `${connectionRows.length} source${connectionRows.length > 1 ? "s" : ""} branchée${connectionRows.length > 1 ? "s" : ""}.`}
				</p>
				<Button onClick={() => setCatalogOpen(true)}>Ajouter une source</Button>
			</div>
			{connectionRows.length === 0 ? (
				<div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
					<p className="text-sm font-medium">Commencez par une source</p>
					<p className="mt-1 text-sm text-muted-foreground">
						PostgreSQL, Stripe, HubSpot ou un fichier. Ensuite vous choisirez
						les streams.
					</p>
					<Button className="mt-4" onClick={() => setCatalogOpen(true)}>
						Choisir un connecteur
					</Button>
				</div>
			) : (
				<ul className="divide-y divide-border rounded-lg border border-border">
					{connectionRows.map((connection) => (
						<li
							key={connection.id}
							className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
						>
							<div className="flex min-w-0 items-start gap-3">
								<ConnectorMark id={connection.connector} size="sm" />
								<div className="min-w-0 space-y-1">
									<p className="font-medium">{connection.name}</p>
									<p className="text-xs text-muted-foreground">
										{connectorLabel(connection.connector, catalog)}
										{" · "}
										{connection.selected_stream_count ?? 0} stream
										{(connection.selected_stream_count ?? 0) > 1
											? "s"
											: ""}{" "}
										retenu
										{(connection.selected_stream_count ?? 0) > 1 ? "s" : ""}
										{connection.last_load_at
											? ` · Bronze ${formatParisDate(connection.last_load_at)}`
											: ""}
									</p>
								</div>
							</div>
							<div className="flex flex-wrap items-center gap-2">
								<Badge
									variant={
										connection.last_test === "ok" ? "secondary" : "outline"
									}
								>
									{testLabel(connection.last_test)}
								</Badge>
								<Button
									onClick={() => {
										openInstall(connection.connector, connection.id);
										void discoverStreams(connection.id);
									}}
								>
									Choisir les streams
								</Button>
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button
											size="icon"
											variant="outline"
											aria-label="Plus d’actions"
										>
											<MoreHorizontalIcon className="size-4" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuItem
											onClick={() => void runTest(connection.id)}
										>
											Tester la connexion
										</DropdownMenuItem>
										<DropdownMenuItem
											onClick={() => {
												setRenameId(connection.id);
												setRenameName(connection.name);
											}}
										>
											Renommer
										</DropdownMenuItem>
										<DropdownMenuItem
											variant="destructive"
											onClick={() =>
												void NiceModal.show(ConfirmationModal, {
													title: "Supprimer la connexion",
													message: `Supprimer ${connection.name} ? Les extraits de cette connexion seront retirés.`,
													confirmLabel: "Supprimer",
													destructive: true,
													onConfirm: async () => {
														await remove.mutateAsync({ id: connection.id });
													},
												})
											}
										>
											Supprimer
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							</div>
						</li>
					))}
				</ul>
			)}
			<Dialog
				open={Boolean(renameTarget)}
				onOpenChange={(open) => {
					if (!open) setRenameId(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Renommer la connexion</DialogTitle>
					</DialogHeader>
					<Input
						value={renameName}
						onChange={(event) => setRenameName(event.target.value)}
					/>
					<DialogFooter>
						<Button variant="outline" onClick={() => setRenameId(null)}>
							Annuler
						</Button>
						<Button
							disabled={!renameName.trim() || !renameId}
							onClick={() => {
								if (!renameId || !renameName.trim()) return;
								rename.mutate({ id: renameId, name: renameName.trim() });
								setRenameId(null);
							}}
						>
							Enregistrer
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
			<Sheet open={catalogOpen} onOpenChange={setCatalogOpen}>
				<SheetContent
					side="right"
					className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
				>
					<SheetHeader>
						<SheetTitle>Choisir un connecteur</SheetTitle>
						<SheetDescription>
							Le secret reste dans le plane. Semforge ne copie pas encore les
							lignes.
						</SheetDescription>
					</SheetHeader>
					<div className="space-y-3 px-4 pb-6">
						<div className="flex flex-col gap-2 sm:flex-row">
							<Input
								value={query}
								onChange={(event) => setQuery(event.target.value)}
								placeholder="Rechercher un connecteur"
								aria-label="Rechercher un connecteur"
							/>
							<select
								className="h-9 rounded-md border border-border bg-background px-2 text-sm"
								value={familyFilter}
								onChange={(event) => setFamilyFilter(event.target.value)}
								aria-label="Filtrer par famille"
							>
								{families.map((family) => (
									<option key={family} value={family}>
										{family === "all"
											? "Toutes les familles"
											: (FAMILY_LABELS[family] ?? family)}
									</option>
								))}
							</select>
						</div>
						{filteredCatalog.length === 0 ? (
							<p className="text-sm text-muted-foreground">
								Aucun connecteur ne correspond.
							</p>
						) : (
							<ul className="divide-y divide-border rounded-lg border border-border">
								{filteredCatalog.map((connector) => {
									const family =
										connector.family ?? connectorMark(connector.id).family;
									return (
										<li key={connector.id}>
											<button
												type="button"
												className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-muted/50"
												onClick={() => openInstall(connector.id)}
											>
												<ConnectorMark id={connector.id} />
												<span className="min-w-0 flex-1">
													<span className="block font-medium">
														{connector.label}
													</span>
													<span className="block text-xs text-muted-foreground">
														{connectorMark(connector.id).detail}
														{" · "}
														{FAMILY_LABELS[family] ?? family}
													</span>
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</SheetContent>
			</Sheet>
			<Sheet
				open={installOpen}
				onOpenChange={(open) => {
					setInstallOpen(open);
					if (!open) {
						setStreams([]);
						setPreviewRows([]);
					}
				}}
			>
				<SheetContent
					side="right"
					className="flex flex-col overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-2xl"
				>
					<SheetHeader>
						<SheetTitle className="flex items-center gap-2">
							{selectedConnector ? (
								<ConnectorMark id={selectedConnector.id} size="sm" />
							) : null}
							{installStep === "connect"
								? selectedConnector
									? `Brancher ${selectedConnector.label}`
									: "Brancher une source"
								: `Streams · ${activeConnection?.name ?? selectedConnector?.label ?? ""}`}
						</SheetTitle>
						<SheetDescription>
							{installStep === "connect"
								? "Ces identifiants servent seulement à lire le catalogue. Le mot de passe n’est pas renvoyé à l’écran."
								: "Cochez les streams utiles. Les tables de bruit restent décochées. Bronze se charge plus tard, à l’étape Lier."}
						</SheetDescription>
						<ol className="mt-3 flex gap-2 text-xs">
							<li
								className={cn(
									"rounded-md border px-2 py-1",
									installStep === "connect"
										? "border-foreground bg-foreground text-background"
										: "border-border text-muted-foreground",
								)}
							>
								1. Connexion
							</li>
							<li
								className={cn(
									"rounded-md border px-2 py-1",
									installStep === "streams"
										? "border-foreground bg-foreground text-background"
										: "border-border text-muted-foreground",
								)}
							>
								2. Streams
							</li>
						</ol>
					</SheetHeader>
					<div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
						{installStep === "connect" && selectedConnector ? (
							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1 sm:col-span-2">
									<Label htmlFor="connection-name">
										Nom <span className="text-destructive">*</span>
									</Label>
									<Input
										id="connection-name"
										value={name}
										onChange={(event) => setName(event.target.value)}
										placeholder="ex. base-atelier"
									/>
								</div>
								{Object.entries(properties).map(([key]) => {
									if (
										FILE_CONNECTORS.has(selectedConnector.id) &&
										HIDDEN_FILE_FIELDS.has(key)
									) {
										return null;
									}
									const required = requiredFields.has(key);
									const wide =
										key === "host" || key === "url" || key === "base_url";
									return (
										<div
											key={key}
											className={cn("space-y-1", wide ? "sm:col-span-2" : "")}
										>
											<Label htmlFor={key}>
												{fieldLabel(key)}
												{required ? (
													<span className="text-destructive"> *</span>
												) : null}
											</Label>
											{key === "sslmode" ? (
												<select
													id={key}
													className="block h-9 w-full rounded-md border border-border bg-background px-2"
													value={config[key] ?? "prefer"}
													onChange={(event) =>
														setConfig((current) => ({
															...current,
															[key]: event.target.value,
														}))
													}
												>
													{SSL_MODES.map((mode) => (
														<option key={mode} value={mode}>
															{mode}
														</option>
													))}
												</select>
											) : (
												<Input
													id={key}
													value={config[key] ?? ""}
													onChange={(event) =>
														setConfig((current) => ({
															...current,
															[key]: event.target.value,
														}))
													}
												/>
											)}
										</div>
									);
								})}
								{(selectedConnector.secret_fields ?? []).map((field) => (
									<div key={field} className="space-y-1 sm:col-span-2">
										<Label htmlFor={field}>
											{fieldLabel(field)}{" "}
											<span className="text-destructive">*</span>
										</Label>
										<Input
											id={field}
											type="password"
											autoComplete="off"
											value={secret[field] ?? ""}
											onChange={(event) =>
												setSecret((current) => ({
													...current,
													[field]: event.target.value,
												}))
											}
										/>
									</div>
								))}
								{FILE_CONNECTORS.has(selectedConnector.id) ? (
									<div className="space-y-1 sm:col-span-2">
										<Label htmlFor="csv-file">
											{selectedConnector.id === "csv"
												? "Fichier CSV"
												: selectedConnector.id === "excel"
													? "Fichier Excel"
													: selectedConnector.id === "parquet"
														? "Fichier Parquet"
														: "Fichier document"}{" "}
											<span className="text-destructive">*</span>
										</Label>
										<Input
											id="csv-file"
											type="file"
											accept={
												selectedConnector.id === "csv"
													? ".csv,text/csv"
													: selectedConnector.id === "excel"
														? ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
														: selectedConnector.id === "parquet"
															? ".parquet,application/octet-stream"
															: ".pdf,.txt,.md,text/plain,application/pdf"
											}
											onChange={(event) =>
												setCsvFile(event.target.files?.[0] ?? null)
											}
										/>
									</div>
								) : null}
							</div>
						) : null}
						{installStep === "streams" ? (
							<div className="space-y-4">
								{discover.isPending && streams.length === 0 ? (
									<p className="text-sm text-muted-foreground">
										Lecture du catalogue…
									</p>
								) : null}
								{streams.length > 0 ? (
									<>
										<p className="text-sm text-muted-foreground">
											{selectedCount} stream{selectedCount > 1 ? "s" : ""}{" "}
											retenu{selectedCount > 1 ? "s" : ""} sur {streams.length}.
										</p>
										<ul className="divide-y divide-border rounded-lg border border-border">
											{streams.map((stream) => {
												const emailColumns = (stream.columns ?? []).filter(
													(column) => looksSensitive(column.name),
												);
												const otherColumns = (stream.columns ?? []).filter(
													(column) => !looksSensitive(column.name),
												);
												return (
													<li
														key={stream.stream}
														className="space-y-2 px-3 py-3"
													>
														<div className="flex flex-wrap items-center justify-between gap-2">
															<label className="flex items-center gap-2 text-sm font-medium">
																<Checkbox
																	checked={Boolean(stream.selected)}
																	onCheckedChange={(value) =>
																		setStreams((current) =>
																			current.map((item) =>
																				item.stream === stream.stream
																					? {
																							...item,
																							selected: value === true,
																						}
																					: item,
																			),
																		)
																	}
																/>
																{stream.stream}
																{stream.excluded ? (
																	<span className="text-xs font-normal text-muted-foreground">
																		bruit
																	</span>
																) : null}
															</label>
															<Button
																size="sm"
																variant="outline"
																onClick={() =>
																	activeId
																		? void preview(activeId, stream.stream)
																		: undefined
																}
															>
																Aperçu
															</Button>
														</div>
														{streamKeyLines(stream).length > 0 ? (
															<ul className="space-y-0.5 text-xs text-muted-foreground">
																{streamKeyLines(stream).map((line) => (
																	<li key={line}>{line}</li>
																))}
															</ul>
														) : null}
														<details className="text-xs text-muted-foreground">
															<summary className="cursor-pointer">
																Colonnes sensibles
																{(stream.sensitive_columns ?? []).length > 0
																	? ` · ${(stream.sensitive_columns ?? []).join(", ")}`
																	: ""}
															</summary>
															<div className="mt-2 space-y-2">
																{emailColumns.map((column) => (
																	<label
																		key={column.name}
																		className="mr-2 inline-flex items-center gap-1"
																	>
																		<Checkbox
																			checked={(
																				stream.sensitive_columns ?? []
																			).includes(column.name)}
																			onCheckedChange={(value) =>
																				setStreams((current) =>
																					current.map((item) => {
																						if (item.stream !== stream.stream) {
																							return item;
																						}
																						const selected = new Set(
																							item.sensitive_columns ?? [],
																						);
																						if (value === true) {
																							selected.add(column.name);
																						} else {
																							selected.delete(column.name);
																						}
																						return {
																							...item,
																							sensitive_columns: [...selected],
																						};
																					}),
																				)
																			}
																		/>
																		{column.name}
																	</label>
																))}
																<div className="flex flex-wrap items-center gap-2">
																	<select
																		className="rounded-md border border-border bg-background px-2 py-1"
																		value={sensitivePick[stream.stream] ?? ""}
																		onChange={(event) =>
																			setSensitivePick((current) => ({
																				...current,
																				[stream.stream]: event.target.value,
																			}))
																		}
																	>
																		<option value="">
																			Ajouter une colonne sensible
																		</option>
																		{otherColumns.map((column) => (
																			<option
																				key={column.name}
																				value={column.name}
																			>
																				{column.name}
																			</option>
																		))}
																	</select>
																	<Button
																		size="sm"
																		variant="outline"
																		disabled={!sensitivePick[stream.stream]}
																		onClick={() => {
																			const column =
																				sensitivePick[stream.stream];
																			if (!column) return;
																			setStreams((current) =>
																				current.map((item) => {
																					if (item.stream !== stream.stream) {
																						return item;
																					}
																					const selected = new Set(
																						item.sensitive_columns ?? [],
																					);
																					selected.add(column);
																					return {
																						...item,
																						sensitive_columns: [...selected],
																					};
																				}),
																			);
																		}}
																	>
																		Ajouter
																	</Button>
																</div>
															</div>
														</details>
													</li>
												);
											})}
										</ul>
									</>
								) : null}
								{previewRows.length > 0 ? (
									<div className="space-y-2">
										<p className="text-sm font-medium">
											Aperçu · {previewStream}
										</p>
										<div className="overflow-x-auto rounded-lg border border-border">
											<Table>
												<TableHeader>
													<TableRow>
														{previewColumns.map((column) => (
															<TableHead key={column}>{column}</TableHead>
														))}
													</TableRow>
												</TableHeader>
												<TableBody>
													{previewRows.slice(0, 5).map((row, index) => (
														<TableRow key={index}>
															{previewColumns.map((column) => (
																<TableCell key={column}>
																	{displayPreviewValue(row[column])}
																</TableCell>
															))}
														</TableRow>
													))}
												</TableBody>
											</Table>
										</div>
									</div>
								) : null}
							</div>
						) : null}
					</div>
					<SheetFooter className="border-t border-border">
						{installStep === "connect" ? (
							<Button
								onClick={() => void saveConnection()}
								disabled={missingRequired() || installBusy}
							>
								{installBusy
									? "Connexion en cours…"
									: "Enregistrer et lire le catalogue"}
							</Button>
						) : (
							<div className="flex w-full flex-wrap justify-end gap-2">
								{activeId ? (
									<Button
										variant="outline"
										disabled={discover.isPending}
										onClick={() => void discoverStreams(activeId)}
									>
										Relire le catalogue
									</Button>
								) : null}
								<Button
									disabled={!activeId || streams.length === 0}
									onClick={async () => {
										await saveSelection();
										setInstallOpen(false);
									}}
								>
									Enregistrer la sélection
								</Button>
							</div>
						)}
					</SheetFooter>
				</SheetContent>
			</Sheet>
		</div>
	);
}
