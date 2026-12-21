import { TRPCError } from "@trpc/server";

import { prisma } from "@/lib/db";
import {
	bulkDeleteNotificationsSchema,
	createNotificationSchema,
	listAdminNotificationsSchema,
	listNotificationRecipientsSchema,
} from "@/schemas/notification-schemas";
import { createTRPCRouter, protectedAdminProcedure } from "@/trpc/init";

const BROADCAST_BATCH_SIZE = 500;

export const adminNotificationRouter = createTRPCRouter({
	list: protectedAdminProcedure
		.input(listAdminNotificationsSchema)
		.query(async ({ input }) => {
			const statusFilter =
				input.statuses.length === 1
					? input.statuses[0] === "read"
						? { readAt: { not: null } }
						: { readAt: null }
					: {};
			const where = {
				...statusFilter,
				...(input.types.length ? { type: { in: input.types } } : {}),
				...(input.query
					? {
							OR: [
								{
									title: {
										contains: input.query,
										mode: "insensitive" as const,
									},
								},
								{
									message: {
										contains: input.query,
										mode: "insensitive" as const,
									},
								},
								{
									user: {
										is: {
											OR: [
												{
													name: {
														contains: input.query,
														mode: "insensitive" as const,
													},
												},
												{
													email: {
														contains: input.query,
														mode: "insensitive" as const,
													},
												},
											],
										},
									},
								},
								{
									createdBy: {
										is: {
											OR: [
												{
													name: {
														contains: input.query,
														mode: "insensitive" as const,
													},
												},
												{
													email: {
														contains: input.query,
														mode: "insensitive" as const,
													},
												},
											],
										},
									},
								},
							],
						}
					: {}),
			};
			const [notifications, total] = await Promise.all([
				prisma.notification.findMany({
					where,
					orderBy: [{ createdAt: "desc" }, { id: "desc" }],
					take: input.limit,
					skip: input.offset,
					select: {
						id: true,
						title: true,
						message: true,
						type: true,
						actionUrl: true,
						readAt: true,
						createdAt: true,
						user: { select: { name: true, email: true } },
						createdBy: { select: { name: true, email: true } },
					},
				}),
				prisma.notification.count({ where }),
			]);

			return { notifications, total };
		}),
	recipients: protectedAdminProcedure
		.input(listNotificationRecipientsSchema)
		.query(async ({ input }) => {
			const activeUserWhere = {
				OR: [{ banned: false }, { banned: null }],
			};
			const where = input.query
				? {
						AND: [
							activeUserWhere,
							{
								OR: [
									{
										name: {
											contains: input.query,
											mode: "insensitive" as const,
										},
									},
									{
										email: {
											contains: input.query,
											mode: "insensitive" as const,
										},
									},
								],
							},
						],
					}
				: activeUserWhere;
			const [users, total] = await Promise.all([
				prisma.user.findMany({
					where,
					orderBy: [{ name: "asc" }, { email: "asc" }, { id: "asc" }],
					select: { id: true, name: true, email: true },
					take: input.limit,
				}),
				prisma.user.count({ where: activeUserWhere }),
			]);

			return { users, total };
		}),
	create: protectedAdminProcedure
		.input(createNotificationSchema)
		.mutation(async ({ ctx, input }) => {
			const actionUrl = input.actionUrl || null;
			if (input.target === "user") {
				const recipient = await prisma.user.findFirst({
					where: {
						id: input.userId,
						OR: [{ banned: false }, { banned: null }],
					},
					select: { id: true },
				});
				if (!recipient) {
					throw new TRPCError({
						code: "NOT_FOUND",
						message: "Recipient not found",
					});
				}
				await prisma.notification.create({
					data: {
						userId: recipient.id,
						createdById: ctx.user.id,
						title: input.title,
						message: input.message,
						type: input.type,
						actionUrl,
					},
				});
				return { count: 1 };
			}

			const count = await prisma.$transaction(async (transaction) => {
				const users = await transaction.user.findMany({
					where: { OR: [{ banned: false }, { banned: null }] },
					select: { id: true },
				});
				if (users.length === 0) {
					throw new TRPCError({
						code: "BAD_REQUEST",
						message: "There are no active users to notify",
					});
				}
				for (
					let offset = 0;
					offset < users.length;
					offset += BROADCAST_BATCH_SIZE
				) {
					const batch = users.slice(offset, offset + BROADCAST_BATCH_SIZE);
					await transaction.notification.createMany({
						data: batch.map((user) => ({
							userId: user.id,
							createdById: ctx.user.id,
							title: input.title,
							message: input.message,
							type: input.type,
							actionUrl,
						})),
					});
				}
				return users.length;
			});
			return { count };
		}),
	bulkDelete: protectedAdminProcedure
		.input(bulkDeleteNotificationsSchema)
		.mutation(({ input }) =>
			prisma.notification.deleteMany({
				where: { id: { in: input.ids } },
			}),
		),
});
