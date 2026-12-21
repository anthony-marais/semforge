"use client";

import { MailIcon } from "lucide-react";
import type * as React from "react";

import Link from "@/components/routing/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupInput,
	InputGroupText,
} from "@/components/ui/input-group";
import { useSearchParams } from "@/hooks/use-app-navigation";
import { useHasHydrated } from "@/hooks/use-has-hydrated";
import { useZodForm } from "@/hooks/use-zod-form";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/constants";
import { getAuthPagePath } from "@/lib/auth/redirect";
import { forgotPasswordSchema } from "@/schemas/auth-schemas";

export function ForgotPasswordCard(): React.JSX.Element {
	const hasHydrated = useHasHydrated();
	const params = useSearchParams();
	const destination = {
		redirectTo: params.get("redirectTo"),
		invitationId: params.get("invitationId"),
	};
	const signInPath = getAuthPagePath("/auth/sign-in", destination);
	const methods = useZodForm({
		schema: forgotPasswordSchema,
		mode: "onSubmit",
		defaultValues: {
			email: "",
		},
	});

	const onSubmit = methods.handleSubmit(async ({ email }) => {
		try {
			const redirectTo = new URL(
				getAuthPagePath("/auth/reset-password", destination),
				window.location.origin,
			).toString();

			const { error } = await authClient.requestPasswordReset({
				email,
				redirectTo,
			});
			if (error) {
				throw error;
			}
		} catch (e) {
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
					Forgot your password?
				</CardTitle>
				<CardDescription>
					No worries! We'll send you a link with instructions on how to reset
					your password.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				{methods.formState.isSubmitSuccessful ? (
					<Alert variant="info">
						<AlertTitle>Link sent</AlertTitle>
						<AlertDescription>
							We have sent you a link to continue. Please check your inbox.
						</AlertDescription>
					</Alert>
				) : (
					<Form {...methods}>
						<form
							method="post"
							className="flex flex-col gap-4"
							noValidate
							onSubmit={onSubmit}
						>
							<FormField
								control={methods.control}
								name="email"
								render={({ field }) => (
									<FormItem asChild>
										<Field>
											<FormLabel>Email</FormLabel>
											<FormControl>
												<InputGroup
													className={field.disabled ? "opacity-50" : ""}
												>
													<InputGroupAddon align="inline-start">
														<InputGroupText>
															<MailIcon className="size-4 shrink-0" />
														</InputGroupText>
													</InputGroupAddon>
													<InputGroupInput
														{...field}
														autoCapitalize="off"
														autoComplete="username"
														disabled={
															!hasHydrated || methods.formState.isSubmitting
														}
														maxLength={255}
														type="email"
														placeholder="you@example.com"
													/>
												</InputGroup>
											</FormControl>
											<FormMessage />
										</Field>
									</FormItem>
								)}
							/>
							{methods.formState.errors.root && (
								<Alert variant="destructive">
									<AlertTitle>
										{methods.formState.errors.root.message}
									</AlertTitle>
								</Alert>
							)}
							<Button
								className="w-full"
								loading={methods.formState.isSubmitting}
								type="submit"
								disabled={!hasHydrated || methods.formState.isSubmitting}
							>
								{methods.formState.isSubmitting
									? "Sending..."
									: "Send instructions"}
							</Button>
						</form>
					</Form>
				)}
			</CardContent>
			<CardFooter className="flex justify-center gap-1 py-4 text-sm text-muted-foreground">
				<span>Remembered your password?</span>
				<Link className="text-foreground underline" href={signInPath}>
					Sign in
				</Link>
			</CardFooter>
		</Card>
	);
}
