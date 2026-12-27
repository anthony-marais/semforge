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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
	host: "Host",
	port: "Port",
	database: "Database",
	user: "User",
	sslmode: "SSL mode",
	schemas: "Schemas",
	password: "Password",
	account_label: "Account label",
	api_base: "API base URL",
	api_key: "API key",
	access_token: "Access token",
	filename: "File name",
	stream: "Stream name",
	endpoint: "Endpoint",
	region: "Region",
	bucket: "Bucket",
	prefix: "Prefix",
	access_key: "Access key",
	secret_key: "Secret key",
	url: "JDBC URL",
	base_url: "Base URL",
	openapi_url: "OpenAPI URL",
	streams: "Streams",
	token: "Bearer token",
};

type Stream = {
	stream: string;
	excluded?: boolean;
	suggested_selected?: boolean;
	selected?: boolean;
	columns?: Array<{ name: string; type?: string }>;
	sensitive_columns?: string[];
};

type Connection = {
	id: string;
	name: string;
	connector: string;
	last_test?: string | null;
	last_load_at?: string | null;
	streams?: Stream[];
};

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
	if (!code) return "Not tested";
	if (code === "ok") return "Test succeeded";
	return `Test failed · ${code}`;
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
	const load = trpc.semforge.loadConnection.useMutation({
		onSuccess: () => {
			void utils.semforge.connections.invalidate();
			toast.success("Selected streams loaded.");
		},
		onError: (error) => toast.error(error.message),
	});
	const remove = trpc.semforge.deleteConnection.useMutation({
		onSuccess: () => {
			void utils.semforge.connections.invalidate();
			toast.success("Connection deleted.");
		},
		onError: (error) => toast.error(error.message),
	});
	const rename = trpc.semforge.patchConnection.useMutation({
		onSuccess: () => {
			void utils.semforge.connections.invalidate();
			toast.success("Connection renamed.");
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
				Sources are hidden for readers.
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
			const firstSelected = next.find((item) => item.selected)?.stream ?? "";
			setPreviewStream(firstSelected);
			if (firstSelected) {
				try {
					await preview(id, firstSelected);
				} catch (error) {
					toast.error(
						error instanceof Error ? error.message : "Preview failed",
					);
				}
			}
			if (next.length === 0) {
				toast.error("Discover returned no streams.");
				return;
			}
			toast.success("Streams discovered. Noise tables stay unchecked.");
		} catch (error) {
			toast.error(error instanceof Error ? error.message : "Discover failed");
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
					toast.error("Upload failed");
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
				toast.error("Save failed");
				return;
			}
			toast.success("Connection saved.");
			setActiveId(created.id);
			const result = await test.mutateAsync({ id: created.id });
			if ((result as { ok?: boolean }).ok) {
				toast.success("Connection test succeeded.");
				await discoverStreams(created.id);
			} else {
				toast.error("Connection test failed.");
			}
		} catch (error) {
			toast.error(error instanceof Error ? error.message : "Save failed");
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
		toast.success("Stream selection saved.");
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

	const runTest = async (id: string) => {
		const result = await test.mutateAsync({ id });
		if ((result as { ok?: boolean }).ok) {
			toast.success("Connection test succeeded.");
			return true;
		}
		toast.error("Connection test failed.");
		return false;
	};

	const previewColumns = previewRows[0] ? Object.keys(previewRows[0]) : [];
	const connectionRows = (connections.data as Connection[] | undefined) ?? [];
	const renameTarget = connectionRows.find((item) => item.id === renameId);
	const families = [
		"all",
		...new Set(
			catalog.map(
				(connector) => connector.family ?? connectorMark(connector.id).family,
			),
		),
	];

	const streamTable =
		activeId && streams.length > 0 ? (
			<div className="space-y-3">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Use</TableHead>
							<TableHead>Stream</TableHead>
							<TableHead>Sensitive columns</TableHead>
							<TableHead />
						</TableRow>
					</TableHeader>
					<TableBody>
						{streams.map((stream) => {
							const emailColumns = (stream.columns ?? []).filter((column) =>
								looksSensitive(column.name),
							);
							const otherColumns = (stream.columns ?? []).filter(
								(column) => !looksSensitive(column.name),
							);
							return (
								<TableRow key={stream.stream}>
									<TableCell>
										<Checkbox
											checked={Boolean(stream.selected)}
											onCheckedChange={(value) =>
												setStreams((current) =>
													current.map((item) =>
														item.stream === stream.stream
															? { ...item, selected: value === true }
															: item,
													),
												)
											}
										/>
									</TableCell>
									<TableCell>
										{stream.stream}
										{stream.excluded ? (
											<span className="ml-2 text-xs text-muted-foreground">
												noise
											</span>
										) : null}
									</TableCell>
									<TableCell className="space-y-2 text-xs">
										{emailColumns.map((column) => (
											<label
												key={column.name}
												className="mr-2 inline-flex items-center gap-1"
											>
												<Checkbox
													checked={(stream.sensitive_columns ?? []).includes(
														column.name,
													)}
													onCheckedChange={(value) =>
														setStreams((current) =>
															current.map((item) => {
																if (item.stream !== stream.stream) return item;
																const selected = new Set(
																	item.sensitive_columns ?? [],
																);
																if (value === true) selected.add(column.name);
																else selected.delete(column.name);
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
												<option value="">Add sensitive column</option>
												{otherColumns.map((column) => (
													<option key={column.name} value={column.name}>
														{column.name}
													</option>
												))}
											</select>
											<Button
												size="sm"
												variant="outline"
												disabled={!sensitivePick[stream.stream]}
												onClick={() => {
													const column = sensitivePick[stream.stream];
													if (!column) return;
													setStreams((current) =>
														current.map((item) => {
															if (item.stream !== stream.stream) return item;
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
												Add
											</Button>
										</div>
										<p className="text-muted-foreground">
											{(stream.sensitive_columns ?? []).join(", ") ||
												"No extra sensitive columns"}
										</p>
									</TableCell>
									<TableCell>
										<Button
											size="sm"
											variant="outline"
											onClick={() => void preview(activeId, stream.stream)}
										>
											Preview
										</Button>
									</TableCell>
								</TableRow>
							);
						})}
					</TableBody>
				</Table>
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={() => void saveSelection()}>
						Save selection
					</Button>
					<Button
						disabled={load.isPending}
						onClick={async () => {
							await saveSelection();
							load.mutate({ id: activeId });
						}}
					>
						Load selected
					</Button>
				</div>
			</div>
		) : null;

	return (
		<div className="space-y-6">
			<div className="space-y-3">
				<p className="text-sm font-medium">Connections</p>
				{connectionRows.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						No connections yet. Install a connector from the catalog.
					</p>
				) : null}
				{connectionRows.map((connection) => (
					<Card key={connection.id}>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<ConnectorMark id={connection.connector} size="sm" />
								{connection.name}
								<span className="font-normal text-muted-foreground">
									· {connectorLabel(connection.connector, catalog)}
								</span>
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-2">
							<p className="text-sm text-muted-foreground">
								{testLabel(connection.last_test)}
							</p>
							<p className="text-sm text-muted-foreground">
								Last load: {formatParisDate(connection.last_load_at)}
							</p>
							<div className="flex flex-wrap items-center gap-2">
								<Button
									variant="outline"
									onClick={() => void runTest(connection.id)}
									disabled={test.isPending}
								>
									Test
								</Button>
								<Button
									onClick={() => {
										openInstall(connection.connector, connection.id);
										void discoverStreams(connection.id);
									}}
								>
									Discover
								</Button>
								<Button
									onClick={() => load.mutate({ id: connection.id })}
									disabled={load.isPending}
								>
									Load
								</Button>
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button
											size="icon"
											variant="outline"
											aria-label="More actions"
										>
											<MoreHorizontalIcon className="size-4" />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuItem
											onClick={() => {
												setRenameId(connection.id);
												setRenameName(connection.name);
											}}
										>
											Rename
										</DropdownMenuItem>
										<DropdownMenuItem
											variant="destructive"
											onClick={() =>
												void NiceModal.show(ConfirmationModal, {
													title: "Delete connection",
													message: `Delete ${connection.name}? Extracts for this connection are removed.`,
													confirmLabel: "Delete",
													destructive: true,
													onConfirm: async () => {
														await remove.mutateAsync({ id: connection.id });
													},
												})
											}
										>
											Delete
										</DropdownMenuItem>
									</DropdownMenuContent>
								</DropdownMenu>
							</div>
						</CardContent>
					</Card>
				))}
			</div>
			<Dialog
				open={Boolean(renameTarget)}
				onOpenChange={(open) => {
					if (!open) setRenameId(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Rename connection</DialogTitle>
					</DialogHeader>
					<Input
						value={renameName}
						onChange={(event) => setRenameName(event.target.value)}
					/>
					<DialogFooter>
						<Button variant="outline" onClick={() => setRenameId(null)}>
							Cancel
						</Button>
						<Button
							disabled={!renameName.trim() || !renameId}
							onClick={() => {
								if (!renameId || !renameName.trim()) return;
								rename.mutate({ id: renameId, name: renameName.trim() });
								setRenameId(null);
							}}
						>
							Save
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
			<div className="space-y-3">
				<div>
					<p className="text-sm font-medium">Connector catalog</p>
					<p className="text-sm text-muted-foreground">
						Install a registered connector. Secrets stay in the plane. A tile
						appears only when the connector is implemented.
					</p>
				</div>
				<div className="flex flex-col gap-2 md:flex-row">
					<Input
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Search connectors"
						aria-label="Search connectors"
					/>
					<select
						className="rounded-md border border-border bg-background px-2 py-1 text-sm"
						value={familyFilter}
						onChange={(event) => setFamilyFilter(event.target.value)}
						aria-label="Filter by family"
					>
						{families.map((family) => (
							<option key={family} value={family}>
								{family === "all"
									? "All families"
									: (FAMILY_LABELS[family] ?? family)}
							</option>
						))}
					</select>
				</div>
				{filteredCatalog.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						No connector matches this search.
					</p>
				) : (
					<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
						{filteredCatalog.map((connector) => {
							const mark = connectorMark(connector.id);
							const family =
								connector.family ?? connectorMark(connector.id).family;
							const needsSecret = (connector.secret_fields ?? []).length > 0;
							const needsFile = FILE_CONNECTORS.has(connector.id);
							return (
								<Card key={connector.id}>
									<CardHeader>
										<CardTitle className="flex items-center gap-2">
											<ConnectorMark id={connector.id} />
											{connector.label}
										</CardTitle>
									</CardHeader>
									<CardContent className="space-y-3 text-sm text-muted-foreground">
										<p>{mark.detail}</p>
										<div className="flex flex-wrap gap-1.5">
											<Badge variant="outline">
												{FAMILY_LABELS[family] ?? family}
											</Badge>
											<Badge variant="outline">
												{needsFile
													? "file upload"
													: needsSecret
														? "secret stored in plane"
														: "no secret"}
											</Badge>
										</div>
										<Button onClick={() => openInstall(connector.id)}>
											Install
										</Button>
									</CardContent>
								</Card>
							);
						})}
					</div>
				)}
			</div>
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
					className="w-full overflow-y-auto sm:max-w-xl"
				>
					<SheetHeader>
						<SheetTitle className="flex items-center gap-2">
							{selectedConnector ? (
								<ConnectorMark id={selectedConnector.id} size="sm" />
							) : null}
							{selectedConnector
								? `Install ${selectedConnector.label}`
								: "Install connector"}
						</SheetTitle>
						<SheetDescription>
							Save the connection, then test, discover, select streams, and
							load. The catalog stays available for another source.
						</SheetDescription>
					</SheetHeader>
					<div className="space-y-4 px-4 pb-6">
						{selectedConnector && !activeId ? (
							<div className="grid gap-3">
								<div className="space-y-1">
									<Label htmlFor="connection-name">
										Name <span className="text-destructive">*</span>
									</Label>
									<Input
										id="connection-name"
										value={name}
										onChange={(event) => setName(event.target.value)}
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
									return (
										<div key={key} className="space-y-1">
											<Label htmlFor={key}>
												{fieldLabel(key)}
												{required ? (
													<span className="text-destructive"> *</span>
												) : null}
											</Label>
											{key === "sslmode" ? (
												<select
													id={key}
													className="block w-full rounded-md border border-border bg-background px-2 py-1"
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
									<div key={field} className="space-y-1">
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
									<div className="space-y-1">
										<Label htmlFor="csv-file">
											{selectedConnector.id === "csv"
												? "CSV file"
												: selectedConnector.id === "excel"
													? "Excel file"
													: selectedConnector.id === "parquet"
														? "Parquet file"
														: "Document file"}{" "}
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
								<Button
									onClick={() => void saveConnection()}
									disabled={missingRequired() || installBusy}
								>
									{installBusy ? "Saving…" : "Save connection"}
								</Button>
							</div>
						) : null}
						{activeId ? (
							<div className="space-y-3">
								<div className="flex flex-wrap gap-2">
									<Button
										variant="outline"
										disabled={test.isPending}
										onClick={() => void runTest(activeId)}
									>
										Test
									</Button>
									<Button
										variant="outline"
										disabled={discover.isPending}
										onClick={() => void discoverStreams(activeId)}
									>
										Discover
									</Button>
								</div>
								{streamTable}
								{previewRows.length > 0 ? (
									<div className="space-y-2">
										<p className="text-sm font-medium">
											Preview · {previewStream}
										</p>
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
								) : null}
							</div>
						) : null}
					</div>
				</SheetContent>
			</Sheet>
		</div>
	);
}
