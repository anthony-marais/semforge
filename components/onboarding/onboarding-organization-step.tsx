"use client";

import { ArrowRightIcon } from "lucide-react";
import type * as React from "react";

import { Button } from "@/components/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useSession } from "@/hooks/use-session";
import { useZodForm } from "@/hooks/use-zod-form";
import { authClient } from "@/lib/auth/client";
import { logger } from "@/lib/logger";
import { createOrganizationFormSchema } from "@/schemas/organization-schemas";
import { trpc } from "@/trpc/client";

export function OnboardingOrganizationStep({
	onCompleted,
}: {
	onCompleted: () => void;
}): React.JSX.Element {
	const { session } = useSession();
	const organizations = trpc.organization.list.useQuery();
	const createOrganization = trpc.organization.create.useMutation();
	const form = useZodForm({
		schema: createOrganizationFormSchema,
		defaultValues: { name: "" },
	});

	if ((organizations.data ?? []).length > 0 || session?.activeOrganizationId) {
		return (
			<div className="space-y-4">
				<p className="text-sm text-muted-foreground">
					Your organization is ready. Continue to open the tenant.
				</p>
				<Button onClick={onCompleted}>
					Continue
					<ArrowRightIcon className="ml-2 size-4 shrink-0" />
				</Button>
			</div>
		);
	}

	const onSubmit = form.handleSubmit(async ({ name }) => {
		try {
			const organization = await createOrganization.mutateAsync({ name });
			await authClient.organization.setActive({
				organizationId: organization.id,
			});
			onCompleted();
		} catch (error) {
			logger.error({ error }, "Failed to create organization");
			form.setError("root", {
				type: "server",
				message: "Could not create the organization. Try again.",
			});
		}
	});

	return (
		<Form {...form}>
			<form className="flex flex-col items-stretch gap-6" onSubmit={onSubmit}>
				<FormField
					control={form.control}
					name="name"
					render={({ field }) => (
						<FormItem>
							<FormLabel>Organization name</FormLabel>
							<FormControl>
								<Input {...field} />
							</FormControl>
							<FormMessage />
						</FormItem>
					)}
				/>
				{form.formState.errors.root ? (
					<p className="text-sm text-destructive">
						{form.formState.errors.root.message}
					</p>
				) : null}
				<Button loading={form.formState.isSubmitting} type="submit">
					Create organization
					<ArrowRightIcon className="ml-2 size-4 shrink-0" />
				</Button>
			</form>
		</Form>
	);
}
