"use client";

import NiceModal from "@ebay/nice-modal-react";
import {
	GitCompareIcon,
	LayersIcon,
	Link2Icon,
	PackageIcon,
	PenLineIcon,
	SlidersHorizontalIcon,
	UsersIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import Link from "@/components/routing/link";
import { PackMark } from "@/components/semforge/connector-mark";
import { MetricFigure } from "@/components/semforge/metric-figure";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { seriesMonths, textValue, truncateHash } from "@/lib/semforge/months";
import { cn } from "@/lib/utils";
import { trpc } from "@/trpc/client";

type Proposal = {
	pack: string;
	version: string;
	score: number;
	inputs: Array<{
		input: string;
		candidates: Array<{
			connection_id: string;
			stream: string;
			columns_map: Record<string, string>;
			method?: string;
			score: number;
		}>;
	}>;
};

type ConnectionDetail = {
	id: string;
	name: string;
	connector: string;
	streams?: Array<{
		stream: string;
		selected?: boolean;
		columns?: Array<{ name: string }>;
	}>;
};

type PackDetail = {
	id: string;
	version: string;
	inputs?: Record<
		string,
		{ required?: boolean; columns: Record<string, { required?: boolean }> }
	>;
	parameters?: Record<string, { default?: unknown; options?: string[] }>;
};

type DefinitionPayload = {
	signed?: {
		version: number;
		pack_version?: string;
		content_hash: string;
		parameters: Record<string, unknown>;
		bindings: Record<string, Binding>;
	} | null;
	draft?: {
		version: number;
		pack_version?: string;
		content_hash: string;
		parameters: Record<string, unknown>;
		bindings: Record<string, Binding>;
	} | null;
	versions?: Array<{ version: number; status: string; content_hash: string }>;
};

type Binding = {
	method?: string;
	connection_id?: string;
	stream?: string;
	columns?: Record<string, string>;
	constants?: Record<string, unknown>;
};

type Identity = {
	unresolved?: Array<{
		left_id: string;
		right_id: string;
		relation: string;
		left_name?: string;
		right_name?: string;
	}>;
};

type Diff = {
	parameters_changed?: boolean;
	bindings_changed?: boolean;
	pack_draft?: boolean;
	has_draft?: boolean;
	period?: string;
	figures?: {
		draft?: {
			rows?: Array<{ value: string }>;
			citation?: { version: string };
		} | null;
		live?: {
			rows?: Array<{ value: string }>;
			citation?: { version: string };
		} | null;
	};
};

const PARAMETER_KEYS = [
	"annual_normalization",
	"discount",
	"trial",
	"paused",
	"unpaid",
	"currency_conversion",
] as const;

const PARAMETER_LABELS: Record<(typeof PARAMETER_KEYS)[number], string> = {
	annual_normalization: "Annual billing",
	discount: "Discounts",
	trial: "Trials",
	paused: "Paused subscriptions",
	unpaid: "Unpaid invoices",
	currency_conversion: "Currency conversion",
};

const STEPS = [
	{ label: "Pack", icon: PackageIcon },
	{ label: "Bindings", icon: Link2Icon },
	{ label: "Parameters", icon: SlidersHorizontalIcon },
	{ label: "Compare", icon: GitCompareIcon },
	{ label: "Identities", icon: UsersIcon },
	{ label: "Sign", icon: PenLineIcon },
] as const;

const PAGE_SIZE = 12;
const MONTHS = seriesMonths();

const RELATION_LABELS = {
	same: "Same account",
	narrower: "Narrower",
	unresolved: "Still open",
} as const;

const COLUMN_LABELS: Record<string, string> = {
	account_id: "Account id",
	month: "Month",
	is_active: "Active flag",
	seats: "Seats",
	unit_price_cents: "Unit price (cents)",
	billing_interval: "Billing interval",
	currency: "Currency",
	discount_rate: "Discount rate",
	is_trial: "Trial flag",
	is_paused: "Paused flag",
	billing_anchor_month: "Billing anchor month",
	plan_id: "Plan id",
	name: "Name",
};

function displayPreviewValue(value: unknown): string {
	const text = textValue(value);
	if (/^[a-f0-9]{32,}$/i.test(text) || text.startsWith("sha256:")) {
		return "hashed";
	}
	return text;
}

const PARAMETER_EFFECTS: Record<string, Record<string, string>> = {
	annual_normalization: {
		divide_by_12: "Spread an annual amount across twelve months.",
		full_in_billing_month: "Count the full annual amount in the billing month.",
	},
	discount: {
		deduct_while_active:
			"Subtract the discount while the subscription is active.",
		ignore: "Keep the list price and ignore discounts.",
	},
	trial: {
		exclude_until_paid: "Leave trials out until the first paid month.",
		include_at_planned_price: "Count trials at the planned price.",
	},
	paused: {
		exclude: "Leave paused subscriptions out of MRR.",
		include: "Keep paused subscriptions in MRR.",
	},
	unpaid: {
		include_until_cancel: "Keep unpaid invoices until cancellation.",
		exclude_from_first_failure: "Drop unpaid invoices from the first failure.",
	},
};

export type DomainsSection = "bind" | "check" | "sign" | "reader";

export function DomainsPanel({
	section,
}: {
	section?: DomainsSection;
} = {}) {
	const utils = trpc.useUtils();
	const context = trpc.semforge.context.useQuery();
	const canIntegrate = Boolean(context.data?.canIntegrate);
	const proposals = trpc.semforge.proposals.useQuery(undefined, {
		enabled: canIntegrate,
		retry: false,
	});
	const packs = trpc.semforge.packs.useQuery();
	const connections = trpc.semforge.connections.useQuery(undefined, {
		enabled: canIntegrate,
	});
	const domain = useActiveDomain();
	const definition = trpc.semforge.definition.useQuery(
		{ domain },
		{ retry: false },
	);
	const definitionPayload = definition.data as DefinitionPayload | undefined;
	const packVersion =
		definitionPayload?.draft?.pack_version ??
		definitionPayload?.signed?.pack_version ??
		"1.0.0";
	const pack = trpc.semforge.pack.useQuery({
		id: domain,
		version: packVersion,
	});
	const [compareMonth, setCompareMonth] = useState<string | null>(null);
	const diff = trpc.semforge.diff.useQuery(
		{ domain: domain, period: compareMonth ?? undefined },
		{ enabled: canIntegrate, retry: false },
	);
	const identity = trpc.semforge.identity.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const health = trpc.semforge.domainHealth.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const compare = trpc.semforge.compareBuilds.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const [previewKey, setPreviewKey] = useState<string | null>(null);
	const previewConnectionId = previewKey?.split(":")[0] ?? "";
	const previewStream = previewKey?.split(":").slice(1).join(":") ?? "";
	const streamPreview = trpc.semforge.preview.useQuery(
		{ id: previewConnectionId, stream: previewStream },
		{
			enabled: canIntegrate && Boolean(previewConnectionId && previewStream),
			retry: false,
		},
	);
	const matches = trpc.semforge.matches.useQuery(
		{ domain: domain },
		{ enabled: canIntegrate, retry: false },
	);
	const decideMatch = trpc.semforge.decideMatch.useMutation({
		onSuccess: async () => {
			await utils.semforge.matches.invalidate();
			await utils.semforge.definition.invalidate();
			toast.success("Match updated.");
		},
		onError: (error) => toast.error(error.message),
	});
	const [matchLeft, setMatchLeft] = useState("");
	const [matchRight, setMatchRight] = useState("");
	const activate = trpc.semforge.activateDomain.useMutation();
	const save = trpc.semforge.saveDefinition.useMutation();
	const buildDraft = trpc.semforge.buildDraft.useMutation({
		onSuccess: async () => {
			await utils.semforge.diff.invalidate();
			await utils.semforge.identity.invalidate();
			await utils.semforge.definition.invalidate();
			toast.success("Draft built.");
		},
		onError: (error) => toast.error(error.message),
	});
	const sign = trpc.semforge.sign.useMutation({
		onSuccess: async () => {
			await utils.semforge.definition.invalidate();
			await utils.semforge.domains.invalidate();
			await utils.semforge.diff.invalidate();
			await utils.semforge.identity.invalidate();
			toast.success("Domain signed.");
		},
		onError: (error) => toast.error(error.message),
	});
	const rollback = trpc.semforge.rollback.useMutation({
		onSuccess: async () => {
			await utils.semforge.definition.invalidate();
			await utils.semforge.diff.invalidate();
			toast.success("Rolled back to the previous signed batch.");
		},
		onError: (error) => toast.error(error.message),
	});
	const saveIdentity = trpc.semforge.saveIdentity.useMutation({
		onSuccess: async () => {
			await utils.semforge.identity.invalidate();
			toast.success("Identity updated.");
		},
		onError: (error) => toast.error(error.message),
	});
	const proposal = (proposals.data as Proposal[] | undefined)?.[0];
	const packDetail = pack.data as PackDetail | undefined;
	const definitionData = definitionPayload;
	const [packId, setPackId] = useState(domain);
	const [bindingsDraft, setBindingsDraft] = useState<Record<
		string,
		Binding
	> | null>(null);
	const [parametersDraft, setParametersDraft] = useState<Record<
		string,
		unknown
	> | null>(null);
	const [streamColumns, setStreamColumns] = useState<
		Record<string, Array<{ name: string }>>
	>({});
	const [step, setStep] = useState(0);
	const [identityPage, setIdentityPage] = useState(0);
	const [identityQuery, setIdentityQuery] = useState("");
	const [identityFilter, setIdentityFilter] = useState<"all" | "missing">(
		"all",
	);
	const proposalBindings = useMemo(() => {
		const next: Record<string, Binding> = {};
		for (const input of proposal?.inputs ?? []) {
			const candidate = input.candidates[0];
			if (!candidate) continue;
			next[input.input] = {
				method: candidate.method ?? "table",
				connection_id: candidate.connection_id,
				stream: candidate.stream,
				columns: candidate.columns_map,
				constants:
					input.input === "subscription_month"
						? { annual_billed_months: 10 }
						: undefined,
			};
		}
		return next;
	}, [proposal]);

	const currentDefinition = definitionData?.draft ?? definitionData?.signed;
	const bindings =
		bindingsDraft ??
		(currentDefinition?.bindings &&
		Object.keys(currentDefinition.bindings).length > 0
			? currentDefinition.bindings
			: proposalBindings);
	const setBindings = (
		updater:
			| Record<string, Binding>
			| ((current: Record<string, Binding>) => Record<string, Binding>),
	) => {
		setBindingsDraft((current) => {
			const base = current ?? bindings;
			return typeof updater === "function" ? updater(base) : updater;
		});
	};
	const defaultParameters = useMemo(() => {
		const defaults: Record<string, unknown> = {};
		for (const key of PARAMETER_KEYS) {
			defaults[key] = packDetail?.parameters?.[key]?.default;
		}
		return defaults;
	}, [packDetail]);
	const parameters =
		parametersDraft ?? currentDefinition?.parameters ?? defaultParameters;
	const setParameters = (
		updater:
			| Record<string, unknown>
			| ((current: Record<string, unknown>) => Record<string, unknown>),
	) => {
		setParametersDraft((current) => {
			const base = current ?? parameters;
			return typeof updater === "function" ? updater(base) : updater;
		});
	};
	const activePackId =
		proposal?.pack && packId === domain ? proposal.pack : packId;

	useEffect(() => {
		if (!canIntegrate) return;
		const ids = (connections.data as Array<{ id: string }> | undefined) ?? [];
		void Promise.all(
			ids.map((item) => utils.semforge.readConnection.fetch({ id: item.id })),
		).then((rows) => {
			const map: Record<string, Array<{ name: string }>> = {};
			for (const row of rows as ConnectionDetail[]) {
				for (const stream of row.streams ?? []) {
					map[`${row.id}:${stream.stream}`] = stream.columns ?? [];
				}
			}
			setStreamColumns(map);
		});
	}, [canIntegrate, connections.data, utils.semforge.readConnection]);

	const streamOptions = useMemo(() => {
		const names = new Map(
			(
				(connections.data as Array<{ id: string; name: string }> | undefined) ??
				[]
			).map((row) => [row.id, row.name]),
		);
		const options: Array<{
			connection_id: string;
			stream: string;
			label: string;
		}> = [];
		for (const [key, columns] of Object.entries(streamColumns)) {
			const [connectionId, ...rest] = key.split(":");
			const stream = rest.join(":");
			if (!connectionId) continue;
			const connectionName = names.get(connectionId) ?? connectionId;
			options.push({
				connection_id: connectionId,
				stream,
				label: `${connectionName} · ${stream} (${columns.length} cols)`,
			});
		}
		return options;
	}, [connections.data, streamColumns]);

	const diffData = diff.data as Diff | undefined;

	if (context.isPending || definition.isPending || pack.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-40" />
			</div>
		);
	}

	if (!canIntegrate || section === "reader") {
		const signed = definitionData?.signed;
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<LayersIcon className="size-4" />
						Signed definition
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-2 text-sm">
					<p>
						{signed
							? `${domain} signed version ${signed.version}`
							: "No signed definition yet."}
					</p>
					{signed?.pack_version ? (
						<Badge variant="outline">pack {signed.pack_version}</Badge>
					) : null}
					<p className="text-muted-foreground">
						Hash {truncateHash(signed?.content_hash, 16)}
					</p>
				</CardContent>
			</Card>
		);
	}

	const showStep = (index: number) => {
		if (!section) return step === index;
		if (section === "bind") return index === 1 || index === 2;
		if (section === "check") return index === 3 || index === 4;
		if (section === "sign") return index === 5;
		return false;
	};

	const saveBindings = async () => {
		try {
			await activate.mutateAsync({ domain: activePackId });
			await save.mutateAsync({
				domain: activePackId,
				bindings,
				parameters,
				packVersion:
					definitionData?.draft?.pack_version ??
					definitionData?.signed?.pack_version,
			});
			await utils.semforge.definition.invalidate();
			toast.success("Draft definition saved.");
		} catch (error) {
			toast.error(error instanceof Error ? error.message : "Save failed");
		}
	};

	const identityData = identity.data as Identity | undefined;
	const unresolved = identityData?.unresolved ?? [];
	const filteredUnresolved = unresolved.filter((pair) => {
		if (identityFilter === "missing" && pair.right_id) return false;
		const haystack = [
			pair.left_name,
			pair.left_id,
			pair.right_name,
			pair.right_id,
			pair.relation,
		]
			.filter(Boolean)
			.join(" ")
			.toLowerCase();
		return haystack.includes(identityQuery.trim().toLowerCase());
	});
	const pageCount = Math.max(
		1,
		Math.ceil(filteredUnresolved.length / PAGE_SIZE),
	);
	const pageItems = filteredUnresolved.slice(
		identityPage * PAGE_SIZE,
		identityPage * PAGE_SIZE + PAGE_SIZE,
	);
	const healthData = health.data as
		| { status?: string; drift?: { ok?: boolean } }
		| undefined;
	const compareData = compare.data as
		| { same_fingerprint?: boolean }
		| undefined;
	const previewRows = ((
		streamPreview.data as { rows?: Array<Record<string, unknown>> } | undefined
	)?.rows ?? []) as Array<Record<string, unknown>>;
	const signedFigure = diffData?.figures?.live;
	const draftFigure = diffData?.figures?.draft;
	const hasDraft = Boolean(definitionData?.draft);
	const signedNoDraft = Boolean(definitionData?.signed) && !hasDraft;
	const needsTwoFactor = Boolean(context.data?.requiresTwoFactorToSign);
	const month = compareMonth ?? diffData?.period ?? "2026-10";
	const inputNames = Object.keys(packDetail?.inputs ?? {});
	const boundCount = inputNames.filter((name) => {
		const binding = bindings[name];
		return Boolean(binding?.connection_id && binding?.stream);
	}).length;
	const matchSummary = matches.data as
		| {
				absent_from_hubspot?: number;
				hubspot_domain_mismatch?: number;
				pairs?: Array<{
					left_id: string;
					right_id: string;
					status: string;
					reason: string;
					left_name?: string;
					right_name?: string;
				}>;
		  }
		| undefined;

	const copyHash = async (value?: string) => {
		if (!value) return;
		await navigator.clipboard.writeText(value);
		toast.success("Hash copied.");
	};

	const confirmSign = () => {
		if (!definitionData?.draft?.content_hash) return;
		void NiceModal.show(ConfirmationModal, {
			title: "Sign this draft?",
			message: "Signing publishes the current draft as the live Gold batch.",
			confirmLabel: "Sign",
			onConfirm: async () => {
				await sign.mutateAsync({
					domain: domain,
					contentHash: definitionData.draft!.content_hash,
				});
			},
		});
	};

	const confirmRollback = () => {
		void NiceModal.show(ConfirmationModal, {
			title: "Roll back the signed batch?",
			message: "The previous signed schema becomes live again.",
			confirmLabel: "Rollback",
			destructive: true,
			onConfirm: async () => {
				await rollback.mutateAsync({ domain: domain });
			},
		});
	};

	return (
		<div className="space-y-4">
			{section ? null : (
				<p className="text-sm text-muted-foreground">
					A domain is a pack activated for this tenant: bindings, signed
					parameters, draft versus live, identities, then signature.
				</p>
			)}
			<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<PackMark id={domain} size="sm" />
						<div>
							<p className="text-xs text-muted-foreground">Pack</p>
							<p className="font-medium">
								{domain} {packVersion}
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<LayersIcon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Live / draft</p>
							<p className="font-medium">
								{definitionData?.signed
									? `signed v${definitionData.signed.version}`
									: "unsigned"}
								{hasDraft ? " · draft open" : ""}
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<Link2Icon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Bindings</p>
							<p className="font-medium">
								{boundCount}/{inputNames.length || 0} inputs
							</p>
						</div>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="flex items-start gap-2 px-3 py-3 text-sm">
						<UsersIcon className="mt-0.5 size-4" />
						<div>
							<p className="text-xs text-muted-foreground">Identities</p>
							<p className="font-medium">{unresolved.length} still open</p>
						</div>
					</CardContent>
				</Card>
			</div>
			{section ? null : (
				<ol className="flex flex-wrap gap-2">
					{STEPS.map((item, index) => {
						const Icon = item.icon;
						const isActive = step === index;
						return (
							<li key={item.label}>
								<button
									type="button"
									onClick={() => setStep(index)}
									className={cn(
										"inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm",
										isActive
											? "border-[var(--signal)] bg-primary text-primary-foreground"
											: "border-border bg-background",
									)}
								>
									<Icon className="size-3.5" />
									{index + 1}. {item.label}
								</button>
							</li>
						);
					})}
				</ol>
			)}
			{signedNoDraft ? (
				<Card>
					<CardContent className="pt-6 text-sm">
						Signed, no pending draft. Version {definitionData?.signed?.version}.
					</CardContent>
				</Card>
			) : null}
			{showStep(0) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PackageIcon className="size-4" />
							1. Pack proposal
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						<p>
							{(packs.data as Array<{ id: string }> | undefined)?.length ?? 0}{" "}
							released pack versions. Browse fiches in Packs, then activate
							here.
						</p>
						{proposal ? (
							<div className="flex flex-wrap items-center gap-2">
								<Badge variant="outline">score {proposal.score}</Badge>
								<Badge variant="outline">
									{proposal.inputs.length} input candidates
								</Badge>
							</div>
						) : (
							<p className="text-muted-foreground">
								No proposal yet. Connect sources first.
							</p>
						)}
						<label className="space-y-1" htmlFor="pack-id">
							<span>Pack</span>
							<select
								id="pack-id"
								className="block w-full rounded-md border border-border bg-background px-2 py-1"
								value={activePackId}
								onChange={(event) => setPackId(event.target.value)}
							>
								<option value={proposal?.pack ?? domain}>
									{proposal
										? `${proposal.pack} ${proposal.version} · score ${proposal.score}`
										: domain}
								</option>
							</select>
						</label>
					</CardContent>
				</Card>
			) : null}
			{showStep(1) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Link2Icon className="size-4" />
							Bind discovered streams
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="h-1.5 overflow-hidden rounded-full border border-border">
							<div
								className="h-full bg-[var(--signal)]"
								style={{
									width: `${
										inputNames.length === 0
											? 0
											: Math.round((boundCount / inputNames.length) * 100)
									}%`,
								}}
							/>
						</div>
						<p className="text-xs text-muted-foreground">
							{boundCount} of {inputNames.length} inputs have a stream.
						</p>
						{Object.entries(packDetail?.inputs ?? {}).map(
							([inputName, spec]) => {
								const binding = bindings[inputName] ?? {};
								const columns =
									streamColumns[`${binding.connection_id}:${binding.stream}`] ??
									[];
								const isBound = Boolean(
									binding.connection_id && binding.stream,
								);
								return (
									<div
										key={inputName}
										className="space-y-2 rounded-md border border-border p-3"
									>
										<div className="flex flex-wrap items-center gap-2">
											<p className="text-sm font-medium">{inputName}</p>
											<Badge variant={spec.required ? "default" : "outline"}>
												{spec.required ? "required" : "optional"}
											</Badge>
											<Badge variant={isBound ? "secondary" : "outline"}>
												{isBound ? "bound" : "unbound"}
											</Badge>
										</div>
										<select
											className="block w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
											value={`${binding.connection_id ?? ""}:${binding.stream ?? ""}`}
											onChange={(event) => {
												const [connectionId, ...rest] =
													event.target.value.split(":");
												const stream = rest.join(":");
												setBindings((current) => ({
													...current,
													[inputName]: {
														...current[inputName],
														connection_id: connectionId,
														stream,
														method: "table",
														columns: current[inputName]?.columns ?? {},
													},
												}));
											}}
										>
											<option value=":">Choose a stream</option>
											{streamOptions.map((option) => (
												<option
													key={`${option.connection_id}:${option.stream}`}
													value={`${option.connection_id}:${option.stream}`}
												>
													{option.label}
												</option>
											))}
										</select>
										{isBound ? (
											<Button
												size="sm"
												variant="outline"
												onClick={() =>
													setPreviewKey(
														`${binding.connection_id}:${binding.stream}`,
													)
												}
											>
												Preview 5 rows
											</Button>
										) : null}
										{previewKey ===
											`${binding.connection_id}:${binding.stream}` &&
										previewRows.length > 0 ? (
											<div className="overflow-auto rounded-md border border-border">
												<Table>
													<TableHeader>
														<TableRow>
															{Object.keys(previewRows[0] ?? {}).map(
																(column) => (
																	<TableHead key={column}>{column}</TableHead>
																),
															)}
														</TableRow>
													</TableHeader>
													<TableBody>
														{previewRows.slice(0, 5).map((row, index) => (
															<TableRow key={index}>
																{Object.keys(previewRows[0] ?? {}).map(
																	(column) => (
																		<TableCell key={column}>
																			{displayPreviewValue(row[column])}
																		</TableCell>
																	),
																)}
															</TableRow>
														))}
													</TableBody>
												</Table>
											</div>
										) : null}
										{domain === "saas_revenue" &&
										inputName === "subscription_month" ? (
											<label
												className="flex items-center gap-2 text-sm"
												htmlFor="annual-billed-months"
											>
												<span className="w-40">annual_billed_months</span>
												<Input
													id="annual-billed-months"
													value={
														binding.constants?.annual_billed_months == null
															? "12"
															: textValue(
																	binding.constants.annual_billed_months,
																)
													}
													onChange={(event) =>
														setBindings((current) => ({
															...current,
															[inputName]: {
																...current[inputName],
																constants: {
																	...(current[inputName]?.constants ?? {}),
																	annual_billed_months: Number(
																		event.target.value,
																	),
																},
															},
														}))
													}
												/>
											</label>
										) : null}
										{Object.keys(spec.columns).map((canon) => {
											const mapped = Boolean(binding.columns?.[canon]);
											return (
												<label
													key={canon}
													className={cn(
														"flex items-center gap-2 rounded-md text-sm",
														mapped ? "" : "bg-muted/40 p-1",
													)}
												>
													<span className="w-44">
														{COLUMN_LABELS[canon] ?? canon}
														<span className="ml-1 text-xs text-muted-foreground">
															{canon}
														</span>
													</span>
													<select
														className="flex-1 rounded-md border border-border bg-background px-2 py-1"
														value={binding.columns?.[canon] ?? ""}
														onChange={(event) =>
															setBindings((current) => ({
																...current,
																[inputName]: {
																	...current[inputName],
																	columns: {
																		...(current[inputName]?.columns ?? {}),
																		[canon]: event.target.value,
																	},
																},
															}))
														}
													>
														<option value="">Unmapped</option>
														{columns.map((column) => (
															<option key={column.name} value={column.name}>
																{column.name}
															</option>
														))}
													</select>
												</label>
											);
										})}
									</div>
								);
							},
						)}
					</CardContent>
				</Card>
			) : null}
			{showStep(2) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<SlidersHorizontalIcon className="size-4" />
							Parameters
						</CardTitle>
					</CardHeader>
					<CardContent className="grid gap-3 md:grid-cols-2">
						{domain !== "saas_revenue" ? (
							<p className="text-sm text-muted-foreground md:col-span-2">
								This pack has no MRR parameters. Save the draft, then build.
							</p>
						) : null}
						{domain === "saas_revenue"
							? PARAMETER_KEYS.filter(
									(key) => key !== "currency_conversion",
								).map((key) => (
									<label key={key} className="space-y-1 text-sm" htmlFor={key}>
										<span>{PARAMETER_LABELS[key]}</span>
										<select
											id={key}
											className="block w-full rounded-md border border-border bg-background px-2 py-1"
											value={textValue(parameters[key])}
											onChange={(event) =>
												setParameters((current) => ({
													...current,
													[key]: event.target.value,
												}))
											}
										>
											{(packDetail?.parameters?.[key]?.options ?? []).map(
												(option) => (
													<option key={option} value={option}>
														{option}
													</option>
												),
											)}
										</select>
										<p className="text-xs text-muted-foreground">
											{PARAMETER_EFFECTS[key]?.[textValue(parameters[key])] ??
												"Choose how this rule applies to signed MRR."}
										</p>
									</label>
								))
							: null}
						{domain === "saas_revenue" ? (
							<label className="space-y-1 text-sm" htmlFor="usd-rate">
								<span>{PARAMETER_LABELS.currency_conversion} · USD rate</span>
								<Input
									id="usd-rate"
									value={String(
										(
											parameters.currency_conversion as
												| { rates?: { USD?: string } }
												| undefined
										)?.rates?.USD ?? "",
									)}
									onChange={(event) =>
										setParameters((current) => ({
											...current,
											currency_conversion: {
												method: "fixed_rates",
												rates: { USD: event.target.value },
											},
										}))
									}
								/>
								<p className="text-xs text-muted-foreground">
									Convert USD invoices to EUR at this fixed rate before MRR is
									signed.
								</p>
							</label>
						) : null}
					</CardContent>
				</Card>
			) : null}
			{showStep(3) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<GitCompareIcon className="size-4" />
							Draft versus live
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						{hasDraft ? (
							<>
								<label className="space-y-1" htmlFor="compare-month">
									<span>Month</span>
									<select
										id="compare-month"
										className="block rounded-md border border-border bg-background px-2 py-1"
										value={month}
										onChange={(event) => setCompareMonth(event.target.value)}
									>
										{MONTHS.map((item) => (
											<option key={item} value={item}>
												{item}
											</option>
										))}
									</select>
								</label>
								<div className="flex flex-wrap gap-1.5">
									<Badge
										variant={
											diffData?.parameters_changed ? "default" : "outline"
										}
									>
										parameters{" "}
										{diffData?.parameters_changed ? "changed" : "same"}
									</Badge>
									<Badge
										variant={diffData?.bindings_changed ? "default" : "outline"}
									>
										bindings {diffData?.bindings_changed ? "changed" : "same"}
									</Badge>
									<Badge variant={diffData?.pack_draft ? "default" : "outline"}>
										pack draft {diffData?.pack_draft ? "yes" : "no"}
									</Badge>
								</div>
								<div className="grid gap-3 md:grid-cols-2">
									<div className="rounded-md border border-border p-3">
										<p className="text-muted-foreground">Draft {month}</p>
										{draftFigure?.rows?.[0] ? (
											<MetricFigure
												value={draftFigure.rows[0].value}
												citation={draftFigure.citation?.version ?? ""}
												unit="EUR"
											/>
										) : (
											<p>No draft figure.</p>
										)}
									</div>
									<div className="rounded-md border border-border p-3">
										<p className="text-muted-foreground">Live {month}</p>
										{signedFigure?.rows?.[0] ? (
											<MetricFigure
												value={signedFigure.rows[0].value}
												citation={signedFigure.citation?.version ?? ""}
												unit="EUR"
											/>
										) : (
											<p>No live figure yet.</p>
										)}
									</div>
								</div>
							</>
						) : (
							<div className="space-y-2">
								<p>No draft to compare yet.</p>
								<Button
									onClick={() => buildDraft.mutate({ domain: domain })}
									disabled={buildDraft.isPending}
								>
									Build draft
								</Button>
								<p className="text-muted-foreground">Live {month}</p>
								{signedFigure?.rows?.[0] ? (
									<MetricFigure
										value={signedFigure.rows[0].value}
										citation={signedFigure.citation?.version ?? ""}
										unit="EUR"
									/>
								) : (
									<p>No live figure yet.</p>
								)}
							</div>
						)}
						<p className="text-muted-foreground">
							Build status: {healthData?.status ?? "none"} · schema drift:{" "}
							{healthData?.drift?.ok ? "none" : "detected"} · fingerprint:{" "}
							{compareData?.same_fingerprint
								? "draft and live match"
								: "draft and live differ or draft is missing"}
						</p>
						<p className="text-muted-foreground">
							Tests:{" "}
							{Array.isArray(
								(health.data as { tests?: unknown } | undefined)?.tests,
							)
								? (
										(
											health.data as {
												tests?: Array<{ status?: string }>;
											}
										).tests ?? []
									).length
								: 0}{" "}
							recorded. Open Build for the SQL of each model.
						</p>
					</CardContent>
				</Card>
			) : null}
			{showStep(4) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<UsersIcon className="size-4" />
							Unresolved identities
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-2 text-sm">
						<p>
							{unresolved.length} still open{" "}
							{unresolved.length === 1 ? "identity" : "identities"}
						</p>
						<div className="flex flex-col gap-2 md:flex-row">
							<Input
								value={identityQuery}
								onChange={(event) => {
									setIdentityQuery(event.target.value);
									setIdentityPage(0);
								}}
								placeholder="Search account or Stripe id"
							/>
							<select
								className="rounded-md border border-border bg-background px-2 py-1"
								value={identityFilter}
								onChange={(event) => {
									setIdentityFilter(event.target.value as "all" | "missing");
									setIdentityPage(0);
								}}
							>
								<option value="all">All still open</option>
								<option value="missing">Missing counterpart</option>
							</select>
						</div>
						{identity.isError ? (
							<p className="text-muted-foreground">
								Identities could not be loaded. Reload Check after the bound
								accounts stream is available.
							</p>
						) : filteredUnresolved.length === 0 ? (
							<p className="text-muted-foreground">
								{unresolved.length === 0
									? "No unresolved identities."
									: "No identity matches this search."}
							</p>
						) : (
							pageItems.map((pair) => (
								<div
									key={`${pair.left_id}-${pair.right_id}`}
									className="flex flex-col gap-2 rounded-md border border-border p-3 md:flex-row md:items-center md:justify-between"
								>
									<span>
										{pair.left_name ?? pair.left_id} ({pair.left_id}) ↔{" "}
										{pair.right_name ?? pair.right_id ?? "—"}
										{pair.right_id ? ` (${pair.right_id})` : ""} ·{" "}
										{RELATION_LABELS[
											pair.relation as keyof typeof RELATION_LABELS
										] ?? pair.relation}
									</span>
									<div className="flex flex-wrap gap-2">
										{(["same", "narrower", "unresolved"] as const).map(
											(relation) => (
												<Button
													key={relation}
													size="sm"
													variant="outline"
													disabled={saveIdentity.isPending}
													onClick={() =>
														saveIdentity.mutate({
															domain: domain,
															pairs: [
																{
																	left_id: pair.left_id,
																	right_id: pair.right_id,
																	relation,
																},
															],
														})
													}
												>
													{RELATION_LABELS[relation]}
												</Button>
											),
										)}
									</div>
								</div>
							))
						)}
						{filteredUnresolved.length > PAGE_SIZE ? (
							<div className="flex items-center gap-2 pt-2">
								<Button
									size="sm"
									variant="outline"
									disabled={identityPage === 0}
									onClick={() =>
										setIdentityPage((page) => Math.max(0, page - 1))
									}
								>
									Previous
								</Button>
								<p>
									Page {identityPage + 1} of {pageCount}
								</p>
								<Button
									size="sm"
									variant="outline"
									disabled={identityPage + 1 >= pageCount}
									onClick={() =>
										setIdentityPage((page) => Math.min(pageCount - 1, page + 1))
									}
								>
									Next
								</Button>
							</div>
						) : null}
						<div className="space-y-2 border-t border-border pt-3">
							<p className="font-medium">HubSpot matches</p>
							<p>
								{matchSummary?.absent_from_hubspot ?? 0} accounts absent from
								HubSpot · {matchSummary?.hubspot_domain_mismatch ?? 0} domain
								mismatches
							</p>
							{(matchSummary?.pairs ?? [])
								.filter(
									(pair) =>
										pair.reason !== "matched" || pair.status !== "accepted",
								)
								.slice(0, 12)
								.map((pair) => (
									<div
										key={`${pair.left_id}-${pair.right_id}-${pair.reason}`}
										className="flex items-center justify-between gap-2"
									>
										<span>
											{pair.left_name ?? pair.left_id} ↔{" "}
											{pair.right_name ?? (pair.right_id || "—")} ·{" "}
											{pair.reason} · {pair.status}
										</span>
										<div className="flex gap-2">
											<Button
												size="sm"
												variant="outline"
												onClick={() =>
													decideMatch.mutate({
														domain: domain,
														left_id: pair.left_id,
														right_id: pair.right_id,
														status: "accepted",
														reason: pair.reason,
													})
												}
											>
												Accept
											</Button>
											<Button
												size="sm"
												variant="outline"
												onClick={() =>
													decideMatch.mutate({
														domain: domain,
														left_id: pair.left_id,
														right_id: pair.right_id,
														status: "refused",
														reason: pair.reason,
													})
												}
											>
												Refuse
											</Button>
										</div>
									</div>
								))}
							<div className="flex flex-wrap gap-2">
								<Input
									placeholder="Account id"
									value={matchLeft}
									onChange={(event) => setMatchLeft(event.target.value)}
								/>
								<Input
									placeholder="HubSpot company id"
									value={matchRight}
									onChange={(event) => setMatchRight(event.target.value)}
								/>
								<Button
									size="sm"
									onClick={() =>
										decideMatch.mutate({
											domain: domain,
											left_id: matchLeft,
											right_id: matchRight,
											status: "accepted",
											reason: "manual",
										})
									}
								>
									Add pair
								</Button>
							</div>
						</div>
					</CardContent>
				</Card>
			) : null}
			{showStep(5) ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<PenLineIcon className="size-4" />
							Sign
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{needsTwoFactor ? (
							<p className="text-sm">
								Two-factor authentication is required to sign.{" "}
								<Link
									href="/dashboard/settings?tab=security"
									className="underline"
								>
									Open Settings
								</Link>
							</p>
						) : null}
						<div className="space-y-2 text-sm">
							<p className="break-all">
								Draft hash {definitionData?.draft?.content_hash ?? "—"}
							</p>
							{definitionData?.draft?.content_hash ? (
								<Button
									size="sm"
									variant="outline"
									onClick={() =>
										void copyHash(definitionData.draft?.content_hash)
									}
								>
									Copy draft hash
								</Button>
							) : null}
							<p className="break-all">
								Signed hash {definitionData?.signed?.content_hash ?? "—"}
							</p>
							{definitionData?.signed?.content_hash ? (
								<Button
									size="sm"
									variant="outline"
									onClick={() =>
										void copyHash(definitionData.signed?.content_hash)
									}
								>
									Copy signed hash
								</Button>
							) : null}
						</div>
						{!context.data?.canSign ? (
							<p className="text-sm text-muted-foreground">
								Ask an owner or admin to sign. Integrators can save and build
								the draft.
							</p>
						) : needsTwoFactor ? (
							<p className="text-sm text-muted-foreground">
								2FA must be enabled before this signature can publish.
							</p>
						) : (
							<p className="text-sm text-muted-foreground">
								Signing publishes the current draft as the live Gold batch.
							</p>
						)}
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Version</TableHead>
									<TableHead>Status</TableHead>
									<TableHead>Hash</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{(definitionData?.versions ?? []).map((item) => (
									<TableRow key={`${item.version}-${item.status}`}>
										<TableCell>{item.version}</TableCell>
										<TableCell>{item.status}</TableCell>
										<TableCell className="break-all">
											{item.content_hash}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						<div className="flex flex-wrap gap-2">
							{hasDraft ? (
								<>
									<Button onClick={() => void saveBindings()}>
										Save draft
									</Button>
									<Button
										variant="outline"
										onClick={() => buildDraft.mutate({ domain: domain })}
									>
										Build draft
									</Button>
								</>
							) : null}
							{context.data?.canSign && definitionData?.draft?.content_hash ? (
								<Button onClick={confirmSign} disabled={needsTwoFactor}>
									Sign
								</Button>
							) : null}
							{context.data?.canSign && definitionData?.signed ? (
								<Button variant="ghost" onClick={confirmRollback}>
									Rollback
								</Button>
							) : null}
							<Link href="/dashboard" className="underline">
								Open Revenue
							</Link>
						</div>
					</CardContent>
				</Card>
			) : null}
			{section === "bind" ? (
				<div className="flex flex-wrap gap-2">
					<Button onClick={() => void saveBindings()}>Save draft</Button>
					<Button
						variant="outline"
						onClick={() => buildDraft.mutate({ domain: domain })}
					>
						Build draft
					</Button>
				</div>
			) : null}
			{section === "check" ? (
				<p className="text-sm text-muted-foreground">
					Inspect the draft models in{" "}
					<Link href="/dashboard/build?tab=models" className="underline">
						Build
					</Link>{" "}
					before signing.
				</p>
			) : null}
			{section ? null : (
				<div className="flex justify-between">
					<Button
						variant="outline"
						disabled={step === 0}
						onClick={() => setStep((current) => Math.max(0, current - 1))}
					>
						Previous step
					</Button>
					<Button
						variant="outline"
						disabled={step === STEPS.length - 1}
						onClick={() =>
							setStep((current) => Math.min(STEPS.length - 1, current + 1))
						}
					>
						Next step
					</Button>
				</div>
			)}
		</div>
	);
}
