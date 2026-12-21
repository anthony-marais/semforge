import { TRPCError } from "@trpc/server";

import { prisma } from "@/lib/db";
import {
	listNotificationsSchema,
	notificationIdSchema,
} from "@/schemas/notification-schemas";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";

export const notificationRouter = createTRPCRouter({
	list: protectedProcedure
		.input(listNotificationsSchema)
		.query(({ ctx, input }) =>
			prisma.notification.findMany({
				where: {
					userId: ctx.user.id,
					readAt: input.status === "unread" ? null : undefined,
				},
				select: {
					id: true,
					title: true,
					message: true,
					type: true,
					actionUrl: true,
					readAt: true,
					createdAt: true,
				},
				orderBy: [{ createdAt: "desc" }, { id: "desc" }],
				take: input.limit,
			}),
		),
	unreadCount: protectedProcedure.query(async ({ ctx }) => ({
		count: await prisma.notification.count({
			where: { userId: ctx.user.id, readAt: null },
		}),
	})),
	get: protectedProcedure
		.input(notificationIdSchema)
		.query(async ({ ctx, input }) => {
			const notification = await prisma.notification.findFirst({
				where: { id: input.id, userId: ctx.user.id },
				select: {
					id: true,
					title: true,
					message: true,
					type: true,
					actionUrl: true,
					readAt: true,
					createdAt: true,
				},
			});
			if (!notification) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Notification not found",
				});
			}
			return notification;
		}),
	markRead: protectedProcedure
		.input(notificationIdSchema)
		.mutation(async ({ ctx, input }) => {
			const result = await prisma.notification.updateMany({
				where: { id: input.id, userId: ctx.user.id, readAt: null },
				data: { readAt: new Date() },
			});
			return { count: result.count };
		}),
	markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
		const result = await prisma.notification.updateMany({
			where: { userId: ctx.user.id, readAt: null },
			data: { readAt: new Date() },
		});
		return { count: result.count };
	}),
});
