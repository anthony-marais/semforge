import { createFileRoute, Outlet } from "@tanstack/react-router";

import { MarketingLayout } from "../components/marketing-layout";

export const Route = createFileRoute("/_marketing")({
	component: () => (
		<MarketingLayout>
			<Outlet />
		</MarketingLayout>
	),
});
