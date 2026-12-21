"use client";

import type * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";
import { trpc } from "@/trpc/client";

export function OnboardingTenantStep({
	onCompleted,
}: {
	onCompleted: () => void;
}): React.JSX.Element {
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	const openTenant = trpc.semforge.openTenant.useMutation();
	const isActive = context.data?.tenantStatus === "active";

	const handleOpen = async () => {
		try {
			await openTenant.mutateAsync();
			toast.success("Tenant opened.");
			onCompleted();
		} catch (error) {
			logger.error({ error }, "Failed to open tenant");
			toast.error(
				"The workspace could not be opened yet. You can retry from Revenue.",
			);
			onCompleted();
		}
	};

	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				{isActive
					? "The tenant is active. Signed figures appear after you connect sources and sign."
					: "Open the tenant so Semforge can create the Gold schemas for this organization."}
			</p>
			<Button onClick={() => void handleOpen()} disabled={openTenant.isPending}>
				{isActive ? "Continue" : "Open tenant"}
			</Button>
		</div>
	);
}
