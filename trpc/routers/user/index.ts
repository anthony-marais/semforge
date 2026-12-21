import {
	ACCOUNT_CHANGED_MESSAGE,
	EXPECTED_ACCOUNT_HEADER,
	matchesAccountScope,
} from "@/lib/auth/account-scope";
import {
	getActiveSessionsForHeaders,
	getSessionForHeaders,
	getUserAccountsForHeaders,
} from "@/lib/auth/request";
import { prisma } from "@/lib/db";
import {
	createTRPCRouter,
	protectedProcedure,
	publicProcedure,
} from "@/trpc/init";

export const userRouter = createTRPCRouter({
	getSession: publicProcedure.query(async ({ ctx }) => {
		const session = await getSessionForHeaders(ctx.headers);
		if (
			session &&
			!matchesAccountScope(
				ctx.headers.get(EXPECTED_ACCOUNT_HEADER),
				session.user.id,
			)
		) {
			throw new TRPCError({
				code: "CONFLICT",
				message: ACCOUNT_CHANGED_MESSAGE,
			});
		}
		return session;
	}),
	getActiveSessions: protectedProcedure.query(
		async ({ ctx }) => await getActiveSessionsForHeaders(ctx.headers),
	),
	getAccounts: protectedProcedure.query(
		async ({ ctx }) => await getUserAccountsForHeaders(ctx.headers),
	),
	completeOnboarding: protectedProcedure.mutation(async ({ ctx }) => {
		await prisma.user.update({
			where: { id: ctx.user.id },
			data: { onboardingComplete: true },
		});
	}),
});
import { TRPCError } from "@trpc/server";
