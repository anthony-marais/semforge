import { TRPCError } from "@trpc/server";
import { z } from "zod/v4";

import { prisma } from "@/lib/db";
import {
	ensureOrganizationTenant,
	openTenant,
	planeFor,
	toTrpcError,
} from "@/lib/plane/client";
import { canIntegrate, canSign } from "@/lib/plane/roles";
import { createTRPCRouter, protectedOrganizationProcedure } from "@/trpc/init";

async function withPlane<T>(
	ctx: {
		organization: { id: string };
		user: { id: string };
		membership: { role: string };
		session: { impersonatedBy?: string | null };
	},
	fn: (plane: Awaited<ReturnType<typeof planeFor>>) => Promise<T>,
): Promise<T> {
	try {
		const plane = await planeFor({
			organizationId: ctx.organization.id,
			userId: ctx.user.id,
			role: ctx.membership.role,
			impersonatedBy: ctx.session.impersonatedBy,
		});
		return await fn(plane);
	} catch (error) {
		toTrpcError(error);
	}
}

export const semforgeRouter = createTRPCRouter({
	context: protectedOrganizationProcedure.query(async ({ ctx }) => {
		const { organization } = await ensureOrganizationTenant(
			ctx.organization.id,
		);
		return {
			role: ctx.membership.role,
			organizationName: organization.name,
			tenantId: organization.tenantId,
			tenantStatus: organization.tenantStatus,
			canSign: canSign(ctx.membership.role),
			canIntegrate: canIntegrate(ctx.membership.role),
			twoFactorEnabled: Boolean(ctx.user.twoFactorEnabled),
			requiresTwoFactorToSign:
				process.env.DATA_PLANE_PLACEMENT !== "atelier" &&
				!ctx.user.twoFactorEnabled,
		};
	}),

	openTenant: protectedOrganizationProcedure.mutation(async ({ ctx }) => {
		if (!canSign(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return openTenant({
			organizationId: ctx.organization.id,
			userId: ctx.user.id,
			role: ctx.membership.role,
		});
	}),

	connectors: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/connectors")),
	),
	connections: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/connections")),
	),
	createConnection: protectedOrganizationProcedure
		.input(
			z.object({
				connector: z.string().min(1),
				name: z.string().min(1),
				config: z.record(z.string(), z.unknown()).default({}),
				secret: z.record(z.string(), z.string()).optional(),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, async (plane) => {
				const catalog = await plane.request<Array<{ id: string }>>(
					"GET",
					"/v1/connectors",
				);
				if (!catalog.some((item) => item.id === input.connector)) {
					throw new TRPCError({
						code: "BAD_REQUEST",
						message: "Unknown connector",
					});
				}
				return plane.request("POST", "/v1/connections", input);
			});
		}),
	readConnection: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/connections/${input.id}`),
			),
		),
	packs: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/packs")),
	),
	pack: protectedOrganizationProcedure
		.input(z.object({ id: z.string(), version: z.string().optional() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) => {
				const query = input.version
					? `?version=${encodeURIComponent(input.version)}`
					: "";
				return plane.request("GET", `/v1/packs/${input.id}${query}`);
			}),
		),
	packModel: protectedOrganizationProcedure
		.input(
			z.object({
				id: z.string(),
				path: z.string(),
				version: z.string().optional(),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) => {
				const path = `/v1/packs/${input.id}/models/${input.path
					.split("/")
					.map(encodeURIComponent)
					.join("/")}`;
				const query = input.version
					? `?version=${encodeURIComponent(input.version)}`
					: "";
				return plane.request("GET", `${path}${query}`);
			}),
		),
	proposePack: protectedOrganizationProcedure
		.input(z.object({ description: z.string().min(1) }))
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/packs/propose", input),
			);
		}),
	metrics: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/metrics")),
	),
	domainSchema: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				target: z.enum(["draft", "live"]).default("live"),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/domains/${input.domain}/schema?target=${input.target}`,
				),
			),
		),
	lineage: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				target: z.enum(["draft", "live"]).default("live"),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/domains/${input.domain}/lineage?target=${input.target}`,
				),
			),
		),
	goldPreview: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				table: z.string(),
				target: z.enum(["draft", "live"]).default("draft"),
			}),
		)
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/domains/${input.domain}/gold/${input.table}/preview?target=${input.target}&limit=20`,
				),
			);
		}),
	compareBuilds: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/builds/compare`),
			);
		}),
	domainHealth: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/health`),
			);
		}),
	packDraft: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/pack-draft`),
			);
		}),
	savePackDraft: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				pack_yaml: z.string(),
				models: z.record(z.string(), z.string()),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}/pack-draft`, {
					pack_yaml: input.pack_yaml,
					models: input.models,
				}),
			);
		}),
	validatePackDraft: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				pack_yaml: z.string(),
				models: z.record(z.string(), z.string()),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request(
					"POST",
					`/v1/domains/${input.domain}/pack-draft/validate`,
					{ pack_yaml: input.pack_yaml, models: input.models },
				),
			);
		}),
	retryRun: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", `/v1/runs/${input.id}/retry`),
			);
		}),
	testConnection: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", `/v1/connections/${input.id}/test`),
			),
		),
	discoverConnection: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", `/v1/connections/${input.id}/discover`),
			),
		),
	patchConnection: protectedOrganizationProcedure
		.input(
			z.object({
				id: z.string(),
				name: z.string().min(1).optional(),
				streams: z.array(z.unknown()).optional(),
			}),
		)
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("PATCH", `/v1/connections/${input.id}`, {
					...(input.name ? { name: input.name } : {}),
					...(input.streams ? { streams: input.streams } : {}),
				}),
			),
		),
	deleteConnection: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("DELETE", `/v1/connections/${input.id}`),
			);
		}),
	loadConnection: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/runs", {
					kind: "load",
					connection_id: input.id,
				}),
			),
		),
	proposals: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/domains/proposals")),
	),
	ontology: protectedOrganizationProcedure.query(({ ctx }) => {
		if (!canIntegrate(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return withPlane(ctx, (plane) => plane.request("GET", "/v1/ontology"));
	}),
	ontologyKnowledge: protectedOrganizationProcedure.query(({ ctx }) => {
		if (!canIntegrate(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return withPlane(ctx, (plane) =>
			plane.request("GET", "/v1/ontology/knowledge"),
		);
	}),
	proposeOntology: protectedOrganizationProcedure.mutation(({ ctx }) => {
		if (!canIntegrate(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return withPlane(ctx, (plane) =>
			plane.request("POST", "/v1/ontology/runs", {}),
		);
	}),
	reshapeDomain: protectedOrganizationProcedure
		.input(
			z.object({
				action: z.enum(["rename", "move", "split", "merge"]),
				candidateId: z.string().min(1),
				targetId: z.string().min(1).optional(),
				name: z.string().min(1).optional(),
				stream: z.string().min(1).optional(),
				streams: z.array(z.string()).optional(),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/ontology/domains/reshape", {
					action: input.action,
					candidate_id: input.candidateId,
					target_id: input.targetId,
					name: input.name,
					stream: input.stream,
					streams: input.streams,
				}),
			);
		}),
	retainDomain: protectedOrganizationProcedure
		.input(z.object({ candidateId: z.string().min(1) }))
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/ontology/domains/retain", {
					candidate_id: input.candidateId,
				}),
			);
		}),
	domains: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/domains")),
	),
	forgetDomain: protectedOrganizationProcedure
		.input(z.object({ domain: z.string().min(1) }))
		.mutation(({ ctx, input }) => {
			if (!canSign(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			if (ctx.session.impersonatedBy) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request(
					"DELETE",
					`/v1/domains/${encodeURIComponent(input.domain)}`,
				),
			);
		}),
	resetDomains: protectedOrganizationProcedure.mutation(({ ctx }) => {
		if (!canSign(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		if (ctx.session.impersonatedBy) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return withPlane(ctx, (plane) =>
			plane.request("POST", "/v1/domains/reset", {}),
		);
	}),
	activateDomain: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}`, {
					status: "active",
				}),
			),
		),
	definition: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/definition`),
			),
		),
	saveDefinition: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				bindings: z.record(z.string(), z.unknown()),
				parameters: z.record(z.string(), z.unknown()),
				packVersion: z.string().optional(),
			}),
		)
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}/definition`, {
					bindings: input.bindings,
					parameters: input.parameters,
					...(input.packVersion ? { pack_version: input.packVersion } : {}),
				}),
			),
		),
	buildDraft: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/runs", {
					kind: "build",
					domain: input.domain,
					target: "draft",
				}),
			),
		),
	buildView: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				target: z.enum(["draft", "live"]).default("draft"),
			}),
		)
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/domains/${input.domain}/build?target=${input.target}`,
				),
			);
		}),
	diff: protectedOrganizationProcedure
		.input(z.object({ domain: z.string(), period: z.string().optional() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/domains/${input.domain}/diff${
						input.period ? `?period=${encodeURIComponent(input.period)}` : ""
					}`,
				),
			),
		),
	identity: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/identity`),
			),
		),
	matches: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/domains/${input.domain}/matches`),
			),
		),
	decideMatch: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				left_id: z.string(),
				right_id: z.string(),
				status: z.enum(["accepted", "refused", "proposed"]),
				reason: z.string().optional(),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}/matches`, input),
			);
		}),
	preview: protectedOrganizationProcedure
		.input(z.object({ id: z.string(), stream: z.string() }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/connections/${input.id}/streams/${encodeURIComponent(input.stream)}/preview?limit=20`,
				),
			),
		),
	createUpload: protectedOrganizationProcedure
		.input(
			z.object({
				filename: z.string(),
				sizeBytes: z.number().int().nonnegative(),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, async (plane) => {
				const created = await plane.request<{
					upload_id: string;
					put_url: string;
				}>("POST", "/v1/uploads", {
					filename: input.filename,
					size_bytes: input.sizeBytes,
				});
				const base =
					process.env.PLANE_PUBLIC_URL ??
					process.env.PLANE_API_URL ??
					"http://localhost:8080";
				return {
					...created,
					put_url: `${base}${created.put_url}`,
				};
			});
		}),
	runs: protectedOrganizationProcedure.query(({ ctx }) => {
		if (!canIntegrate(ctx.membership.role)) {
			throw new TRPCError({ code: "FORBIDDEN" });
		}
		return withPlane(ctx, (plane) => plane.request("GET", "/v1/runs"));
	}),
	runLogs: protectedOrganizationProcedure
		.input(z.object({ id: z.string() }))
		.query(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("GET", `/v1/runs/${input.id}/logs`),
			);
		}),
	saveIdentity: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				pairs: z.array(
					z.object({
						left_id: z.string(),
						right_id: z.string().optional(),
						relation: z.enum(["same", "narrower", "unresolved"]),
					}),
				),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}/identity`, {
					pairs: input.pairs,
				}),
			);
		}),
	schedule: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string(),
				cadence: z.enum(["manual", "daily"]),
			}),
		)
		.mutation(({ ctx, input }) => {
			if (!canSign(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return withPlane(ctx, (plane) =>
				plane.request("PUT", `/v1/domains/${input.domain}`, {
					status: "active",
					schedule: {
						cadence: input.cadence,
						at_time: "06:00",
						timezone: "Europe/Paris",
					},
				}),
			);
		}),
	exportPbip: protectedOrganizationProcedure
		.input(z.object({ domain: z.string().min(1) }))
		.mutation(({ ctx, input }) => {
			if (!canIntegrate(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			if (ctx.session.impersonatedBy) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Forbidden under impersonation",
				});
			}
			const domain = input.domain;
			const query = `?domain=${encodeURIComponent(domain)}`;
			return withPlane(ctx, async (plane) => {
				const zip = await plane.request<ArrayBuffer>(
					"GET",
					`/v1/exports/pbip${query}`,
				);
				return { zipBase64: Buffer.from(zip).toString("base64") };
			});
		}),
	sign: protectedOrganizationProcedure
		.input(z.object({ domain: z.string(), contentHash: z.string() }))
		.mutation(({ ctx, input }) => {
			if (!canSign(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			if (ctx.session.impersonatedBy) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Forbidden under impersonation",
				});
			}
			if (
				process.env.DATA_PLANE_PLACEMENT !== "atelier" &&
				!ctx.user.twoFactorEnabled
			) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Enable two-factor authentication before signing.",
				});
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", `/v1/domains/${input.domain}/definition/sign`, {
					content_hash: input.contentHash,
				}),
			);
		}),
	rollback: protectedOrganizationProcedure
		.input(z.object({ domain: z.string() }))
		.mutation(({ ctx, input }) => {
			if (!canSign(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			if (ctx.session.impersonatedBy) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Forbidden under impersonation",
				});
			}
			return withPlane(ctx, (plane) =>
				plane.request("POST", `/v1/domains/${input.domain}/rollback`),
			);
		}),
	queryMetric: protectedOrganizationProcedure
		.input(
			z.object({
				metric: z.string(),
				domain: z.string().min(1),
				period: z.object({ from: z.string(), to: z.string() }),
				target: z.enum(["draft", "live"]).default("live"),
				group_by: z.array(z.string()).optional(),
				plan: z.string().optional(),
				top: z.number().int().positive().max(50).optional(),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/metrics/query", input),
			),
		),
	explain: protectedOrganizationProcedure
		.input(
			z.object({
				metric: z.string(),
				domain: z.string().min(1),
				period: z.object({ from: z.string(), to: z.string() }),
				target: z.enum(["draft", "live"]).default("live"),
				plan: z.string().optional(),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/metrics/explain", input),
			),
		),
	stripeGap: protectedOrganizationProcedure
		.input(
			z.object({
				period: z.object({ from: z.string(), to: z.string() }),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/metrics/stripe-gap", input),
			),
		),
	reconcile: protectedOrganizationProcedure
		.input(
			z.object({
				metric: z.string(),
				domain: z.string().min(1),
				period: z.object({ from: z.string(), to: z.string() }),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/metrics/reconcile", input),
			),
		),
	reports: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/reports")),
	),
	report: protectedOrganizationProcedure
		.input(
			z.object({
				reportId: z.string().optional(),
				domain: z.string().min(1),
				period: z.object({ from: z.string(), to: z.string() }),
				target: z.enum(["draft", "live"]).default("live"),
				plan: z.string().optional(),
				group_by: z.array(z.string()).optional(),
			}),
		)
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"POST",
					`/v1/reports/${input.reportId ?? `signed_${input.domain ?? "domain"}`}/data`,
					input,
				),
			),
		),
	ask: protectedOrganizationProcedure
		.input(
			z.object({
				question: z.string().min(1),
				domain: z.string().min(1),
			}),
		)
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/assistant/ask", input),
			),
		),
	published: protectedOrganizationProcedure
		.input(z.object({ domain: z.string().min(1) }))
		.query(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request(
					"GET",
					`/v1/published?domain=${encodeURIComponent(input.domain)}`,
				),
			),
		),
	lookupEntity: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string().min(1),
				dataset: z.string().optional(),
				concept: z.string().optional(),
				key: z.string().optional(),
				value: z.string().optional(),
				target: z.enum(["draft", "live"]).default("live"),
			}),
		)
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/records/lookup", input),
			),
		),
	queryRecords: protectedOrganizationProcedure
		.input(
			z.object({
				domain: z.string().min(1),
				dataset: z.string().optional(),
				concept: z.string().optional(),
				group_by: z.array(z.string()).optional(),
				filters: z.record(z.string(), z.string()).optional(),
				period: z
					.object({
						from: z.string().optional(),
						to: z.string().optional(),
					})
					.optional(),
				limit: z.number().optional(),
				target: z.enum(["draft", "live"]).default("live"),
			}),
		)
		.mutation(({ ctx, input }) =>
			withPlane(ctx, (plane) =>
				plane.request("POST", "/v1/records/query", input),
			),
		),
	status: protectedOrganizationProcedure.query(({ ctx }) =>
		withPlane(ctx, (plane) => plane.request("GET", "/v1/status")),
	),
	thresholds: protectedOrganizationProcedure.query(({ ctx }) =>
		prisma.metricThresholdRule.findMany({
			where: { organizationId: ctx.organization.id },
			orderBy: { createdAt: "desc" },
		}),
	),
	createThreshold: protectedOrganizationProcedure
		.input(
			z.object({
				metric: z.string().min(1),
				period: z.string().min(1),
				operator: z.enum(["gt", "gte", "lt", "lte", "eq"]),
				threshold: z.string().regex(/^\d+(\.\d{1,2})?$/),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			if (!canSign(ctx.membership.role)) {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			return prisma.metricThresholdRule.create({
				data: {
					organizationId: ctx.organization.id,
					metric: input.metric,
					period: input.period,
					operator: input.operator,
					threshold: input.threshold,
				},
			});
		}),
	reportSubscriptions: protectedOrganizationProcedure.query(({ ctx }) =>
		prisma.reportSubscription.findMany({
			where: { organizationId: ctx.organization.id },
			orderBy: { createdAt: "desc" },
		}),
	),
	subscribeReport: protectedOrganizationProcedure
		.input(z.object({ email: z.string().email() }))
		.mutation(({ ctx, input }) =>
			prisma.reportSubscription.upsert({
				where: {
					organizationId_email: {
						organizationId: ctx.organization.id,
						email: input.email,
					},
				},
				create: {
					organizationId: ctx.organization.id,
					email: input.email,
				},
				update: {},
			}),
		),
	eraseTenant: protectedOrganizationProcedure
		.input(z.object({ confirm: z.string().min(1) }))
		.mutation(async ({ ctx, input }) => {
			if (ctx.membership.role !== "owner") {
				throw new TRPCError({ code: "FORBIDDEN" });
			}
			if (ctx.session.impersonatedBy) {
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "Forbidden under impersonation",
				});
			}
			if (
				input.confirm !== ctx.organization.slug &&
				input.confirm !== ctx.organization.name
			) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "Type the organization slug to confirm.",
				});
			}
			const plane = await planeFor({
				organizationId: ctx.organization.id,
				userId: ctx.user.id,
				role: ctx.membership.role,
			});
			const response = await fetch(
				`${process.env.PLANE_API_URL ?? "http://localhost:8080"}/v1/tenant`,
				{
					method: "DELETE",
					headers: {
						Authorization: `Bearer ${plane.token}`,
						"X-Confirm-Tenant": plane.tenantId,
					},
				},
			);
			if (!response.ok) {
				throw new TRPCError({ code: "BAD_REQUEST", message: "Erase failed" });
			}
			await prisma.organization.update({
				where: { id: ctx.organization.id },
				data: { tenantStatus: "erased" },
			});
			return { status: "erased" };
		}),
});

export const planePublicUrl = () =>
	process.env.PLANE_PUBLIC_URL ??
	process.env.PLANE_API_URL ??
	"http://localhost:8080";
