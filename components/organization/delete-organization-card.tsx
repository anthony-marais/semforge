"use client";

import NiceModal from "@ebay/nice-modal-react";
import { useQueryClient } from "@tanstack/react-query";
import type * as React from "react";
import { toast } from "sonner";

import { ConfirmationModal } from "@/components/confirmation-modal";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useProgressRouter } from "@/hooks/use-progress-router";
import { authClient } from "@/lib/auth/client";
import { trpc } from "@/trpc/client";
import { clearOrganizationScopedQueries } from "@/trpc/query-client";

interface DeleteOrganizationCardProps {
	canDelete: boolean;
}

export function DeleteOrganizationCard({
	canDelete,
}: DeleteOrganizationCardProps): React.JSX.Element {
	const router = useProgressRouter();
	const queryClient = useQueryClient();
	const utils = trpc.useUtils();
	const { data: organization } = authClient.useActiveOrganization();

	const handleDelete = () => {
		if (!canDelete || !organization) {
			return;
		}

		void NiceModal.show(ConfirmationModal, {
			title: "Supprimer l’organisation",
			message: `Are you sure you want to delete the organization "${organization.name}"? This action cannot be undone and all data will be permanently deleted.`,
			destructive: true,
			requiredText: organization.name,
			confirmLabel: "Supprimer l’organisation",
			onConfirm: async () => {
				const { error } = await authClient.organization.delete({
					organizationId: organization.id,
				});

				if (error) {
					toast.error(
						"We were unable to delete your organization. Please try again later.",
					);
					return;
				}

				// Explicitly unset the active organization
				await authClient.organization.setActive({
					organizationId: null,
				});

				// Clear organization-scoped queries to prevent stale data
				clearOrganizationScopedQueries(queryClient);

				toast.success("Your organization has been deleted.");
				await Promise.all([
					utils.organization.list.invalidate(),
					utils.admin.organization.list.invalidate(),
				]);
				router.replace("/dashboard");
			},
		});
	};

	return (
		<Card className="border border-destructive">
			<CardHeader>
				<CardTitle>Zone sensible</CardTitle>
				<CardDescription>
					{canDelete
						? "Cette section contient des actions irréversibles."
						: "Seul le propriétaire peut supprimer cette organisation."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="flex flex-col space-y-4">
					<div className="flex flex-col space-y-1">
						<span className="text-sm font-medium">
							Supprimer l’organisation
						</span>
						<p className="text-sm text-muted-foreground">
							Cette action est irréversible. Toutes les données de cette
							organisation seront supprimées.
						</p>
					</div>
					<div>
						<Button
							type="button"
							variant="destructive"
							onClick={handleDelete}
							disabled={!canDelete}
						>
							Supprimer l’organisation
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
