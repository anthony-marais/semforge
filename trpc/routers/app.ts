import { lazy } from "@trpc/server";

import { createTRPCRouter } from "@/trpc/init";

export const appRouter = createTRPCRouter({
	admin: lazy(() => import("./admin")),
	contact: lazy(() => import("./contact")),
	organization: lazy(() => import("./organization")),
	notification: lazy(() => import("./notification")),
	user: lazy(() => import("./user")),
	semforge: lazy(() =>
		import("./semforge").then((module) => module.semforgeRouter),
	),
});

// export type definition of API
export type AppRouter = typeof appRouter;
