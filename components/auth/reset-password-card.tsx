"use client";

import { LockIcon } from "lucide-react";
import * as React from "react";

import { PasswordFormMessage } from "@/components/auth/password-form-message";
import Link from "@/components/routing/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { InputPassword } from "@/components/ui/custom/input-password";
import { Field } from "@/components/ui/field";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
} from "@/components/ui/form";
import { useSearchParams } from "@/hooks/use-app-navigation";
import { useHasHydrated } from "@/hooks/use-has-hydrated";
import { useZodForm } from "@/hooks/use-zod-form";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/constants";
import { getAuthPagePath } from "@/lib/auth/redirect";
import { resetPasswordSchema } from "@/schemas/auth-schemas";

export function ResetPasswordCard(): React.JSX.Element {
	const searchParams = useSearchParams();
	const context = {
		token: searchParams.get("token"),
		error: searchParams.get("error"),
		redirectTo: searchParams.get("redirectTo"),
		invitationId: searchParams.get("invitationId"),
	};
	return (
		<ResetPasswordForm
			key={JSON.stringify([context.token, context.error])}
			{...context}
		/>
	);
}

function ResetPasswordForm({
	token,
	error,
	redirectTo,
	invitationId,
}: {
	token: string | null;
	error: string | null;
	redirectTo: string | null;
	invitationId: string | null;
}): React.JSX.Element {
	const hasHydrated = useHasHydrated();
	const destination = {
		redirectTo,
		invitationId,
	};
	const signInPath = getAuthPagePath("/auth/sign-in", destination);
	const forgotPath = getAuthPagePath("/auth/forgot-password", destination);
	const [invalidLink, setInvalidLink] = React.useState(
		!token || error !== null,
	);

	const methods = useZodForm({
		schema: resetPasswordSchema,
		defaultValues: {
			password: "",
		},
	});

	const onSubmit = methods.handleSubmit(async ({ password }) => {
		try {
			const { error } = await authClient.resetPassword({
				token: token ?? undefined,
				newPassword: password,
			});

			if (error) {
				throw error;
			}
		} catch (e) {
			if (
				e &&
				typeof e === "object" &&
				"code" in e &&
				e.code === "INVALID_TOKEN"
			)
				setInvalidLink(true);
			methods.setError("root", {
				message: getAuthErrorMessage(
					e && typeof e === "object" && "code" in e
						? (e.code as string)
						: undefined,
				),
			});
		}
	});

	return (
		<Card className="w-full border-transparent px-0 py-8 [--card-spacing:--spacing(8)] dark:border-border">
			<CardHeader>
				<CardTitle className="text-base lg:text-lg">
					Reset your password
				</CardTitle>
				<CardDescription>
					Use the form below to change your password.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				{invalidLink ? (
					<div className="flex flex-col gap-4">
						<Alert variant="destructive">
							<AlertDescription>
								This reset link is invalid or has expired. Request a new link to
								continue.
							</AlertDescription>
						</Alert>
						<Link href={forgotPath} className={buttonVariants()}>
							Request a new reset link
						</Link>
					</div>
				) : methods.formState.isSubmitSuccessful ? (
					<div className="flex flex-col items-center gap-4">
						<Alert variant="info" className="w-full">
							<AlertDescription>
								Your password has been reset successfully.
							</AlertDescription>
						</Alert>
						<Link
							href={signInPath}
							className={buttonVariants({ className: "w-full" })}
						>
							Go to login page
						</Link>
					</div>
				) : (
					<Form {...methods}>
						<form
							method="post"
							className="flex flex-col items-stretch gap-4"
							onSubmit={onSubmit}
						>
							<FormField
								control={methods.control}
								name="password"
								render={({ field }) => (
									<FormItem asChild>
										<Field>
											<FormLabel>New password</FormLabel>
											<FormControl>
												<InputPassword
													autoCapitalize="off"
													autoComplete="new-password"
													disabled={
														!hasHydrated || methods.formState.isSubmitting
													}
													maxLength={72}
													placeholder="Enter your new password"
													startAdornment={
														<LockIcon className="size-4 shrink-0" />
													}
													{...field}
												/>
											</FormControl>
											<PasswordFormMessage
												password={methods.watch("password")}
											/>
										</Field>
									</FormItem>
								)}
							/>
							{methods.formState.errors.root && (
								<Alert variant="destructive">
									<AlertDescription>
										{methods.formState.errors.root.message}
									</AlertDescription>
								</Alert>
							)}
							<Button
								type="submit"
								className="w-full"
								loading={methods.formState.isSubmitting}
								disabled={!hasHydrated || methods.formState.isSubmitting}
							>
								{methods.formState.isSubmitting
									? "Resetting..."
									: "Reset password"}
							</Button>
						</form>
					</Form>
				)}
			</CardContent>
			{!methods.formState.isSubmitSuccessful && (
				<CardFooter className="flex justify-center gap-1 py-4 text-sm text-muted-foreground">
					<span>Remember your password?</span>
					<Link className="text-foreground underline" href={signInPath}>
						Sign in
					</Link>
				</CardFooter>
			)}
		</Card>
	);
}
