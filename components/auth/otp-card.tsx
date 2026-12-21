"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import * as React from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Input } from "@/components/ui/input";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSeparator,
	InputOTPSlot,
} from "@/components/ui/input-otp";
import { authConfig } from "@/config/auth.config";
import { useRouter, useSearchParams } from "@/hooks/use-app-navigation";
import { useHasHydrated } from "@/hooks/use-has-hydrated";
import { useZodForm } from "@/hooks/use-zod-form";
import { authClient } from "@/lib/auth/client";
import { getAuthErrorMessage } from "@/lib/auth/constants";
import { getAuthPagePath, getAuthRedirectPath } from "@/lib/auth/redirect";
import { backupCodeSchema, otpSchema } from "@/schemas/auth-schemas";

type VerificationMode = "totp" | "backup-code";

const INVALID_BACKUP_CODE_MESSAGE =
	"That backup code did not work. Each code can be used once.";

const ENDED_CHALLENGE_CODES = new Set([
	"INVALID_TWO_FACTOR_COOKIE",
	"TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE",
]);

export function OtpCard({
	challenge = true,
}: {
	challenge?: boolean;
}): React.JSX.Element {
	const hasHydrated = useHasHydrated();
	const [challengeRejected, setChallengeRejected] = React.useState(false);
	const ended = !challenge || challengeRejected;
	const searchParams = useSearchParams();
	const router = useRouter();
	const [isSwitching, setIsSwitching] = React.useState(false);
	const [switchError, setSwitchError] = React.useState<string | null>(null);
	const [isVerifying, setIsVerifying] = React.useState(false);
	const operationRef = React.useRef<"verify" | "cancel" | null>(null);
	const isBusy = isVerifying || isSwitching;
	const [mode, setMode] = React.useState<VerificationMode>("totp");

	const redirectPath = getAuthRedirectPath({
		invitationId: searchParams.get("invitationId"),
		redirectTo: searchParams.get("redirectTo"),
		fallback: authConfig.redirectAfterSignIn,
	});

	const methods = useZodForm({
		schema: otpSchema,
		defaultValues: {
			code: "",
		},
	});
	const backupCodeMethods = useZodForm({
		schema: backupCodeSchema,
		defaultValues: {
			code: "",
		},
	});

	const verifyCode = async (code: string) => {
		if (operationRef.current || ended) {
			return;
		}

		operationRef.current = "verify";
		setIsVerifying(true);
		methods.clearErrors("root");

		try {
			const { error } = await authClient.twoFactor.verifyTotp({
				code,
			});

			if (error) {
				throw error;
			}

			window.location.assign(redirectPath);
		} catch (e) {
			if (
				e &&
				typeof e === "object" &&
				"code" in e &&
				ENDED_CHALLENGE_CODES.has(String(e.code))
			) {
				setChallengeRejected(true);
			}
			methods.setError("root", {
				message: getAuthErrorMessage(
					e && typeof e === "object" && "code" in e
						? (e.code as string)
						: undefined,
				),
			});
			operationRef.current = null;
			setIsVerifying(false);
		}
	};

	const onSubmit = methods.handleSubmit(({ code }) => verifyCode(code));
	const onBackupCodeSubmit = backupCodeMethods.handleSubmit(
		async ({ code }) => {
			if (operationRef.current || ended) {
				return;
			}

			operationRef.current = "verify";
			setIsVerifying(true);
			backupCodeMethods.clearErrors("root");

			try {
				const { error } = await authClient.twoFactor.verifyBackupCode({
					code: code.trim(),
				});

				if (error) {
					throw error;
				}

				window.location.assign(redirectPath);
			} catch (error) {
				const code =
					error && typeof error === "object" && "code" in error
						? (error.code as string)
						: undefined;
				if (code && ENDED_CHALLENGE_CODES.has(code)) setChallengeRejected(true);
				backupCodeMethods.setError("root", {
					message:
						code === "INVALID_BACKUP_CODE"
							? INVALID_BACKUP_CODE_MESSAGE
							: getAuthErrorMessage(code),
				});
				operationRef.current = null;
				setIsVerifying(false);
			}
		},
	);

	const switchMode = (nextMode: VerificationMode): void => {
		if (operationRef.current) return;
		setMode(nextMode);
		methods.reset({ code: "" });
		backupCodeMethods.reset({ code: "" });
	};

	const switchAccount = async (): Promise<void> => {
		if (operationRef.current) return;
		operationRef.current = "cancel";
		setIsSwitching(true);
		setSwitchError(null);
		try {
			const { error } = await authClient.$fetch("/two-factor/cancel", {
				method: "POST",
				body: {},
			});
			if (error) throw error;
			await router.replace(
				getAuthPagePath("/auth/sign-in", {
					redirectTo: searchParams.get("redirectTo"),
					invitationId: searchParams.get("invitationId"),
				}),
			);
		} catch (error) {
			operationRef.current = null;
			const accountChanged =
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "ACTIVE_ACCOUNT_CHANGED";
			setSwitchError(
				accountChanged
					? getAuthErrorMessage("ACTIVE_ACCOUNT_CHANGED")
					: "Could not cancel this sign-in. Please try again.",
			);
			setIsSwitching(false);
		}
	};

	return (
		<Card className="w-full border-transparent px-0 py-8 [--card-spacing:--spacing(8)] dark:border-border">
			<CardHeader>
				<CardTitle className="text-base lg:text-lg">
					<h1>{ended ? "Sign in again" : "Verify your account"}</h1>
				</CardTitle>
				<CardDescription>
					{ended
						? "This sign-in has expired or is no longer available."
						: mode === "totp"
							? "Enter the one-time password from your authenticator app to continue."
							: "Enter one of the backup codes you saved when you set up two-factor authentication."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{ended ? (
					<p>Sign in again to request a new verification challenge.</p>
				) : mode === "totp" ? (
					<Form {...methods}>
						<form
							method="post"
							className="flex flex-col items-stretch gap-4"
							onSubmit={onSubmit}
						>
							<FormField
								control={methods.control}
								name="code"
								render={({ field }) => (
									<FormItem asChild>
										<Field>
											<FormLabel>One-time password</FormLabel>
											<FormControl>
												<InputOTP
													maxLength={6}
													pattern={REGEXP_ONLY_DIGITS}
													inputMode="numeric"
													{...field}
													disabled={!hasHydrated || isBusy}
													autoComplete="one-time-code"
													onChange={(value) => {
														field.onChange(value);
													}}
													onComplete={(value) => {
														methods.setValue("code", value);
														void onSubmit();
													}}
												>
													<InputOTPGroup>
														<InputOTPSlot
															className="size-10 text-lg"
															index={0}
														/>
														<InputOTPSlot
															className="size-10 text-lg"
															index={1}
														/>
														<InputOTPSlot
															className="size-10 text-lg"
															index={2}
														/>
													</InputOTPGroup>
													<InputOTPSeparator className="opacity-40" />
													<InputOTPGroup>
														<InputOTPSlot
															className="size-10 text-lg"
															index={3}
														/>
														<InputOTPSlot
															className="size-10 text-lg"
															index={4}
														/>
														<InputOTPSlot
															className="size-10 text-lg"
															index={5}
														/>
													</InputOTPGroup>
												</InputOTP>
											</FormControl>
											<FormMessage />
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
							<div className="flex flex-col gap-3">
								<Button
									loading={isVerifying}
									disabled={!hasHydrated || isBusy}
									type="submit"
								>
									Verify
								</Button>
								<Button
									disabled={!hasHydrated || isBusy}
									onClick={() => switchMode("backup-code")}
									type="button"
									variant="link"
								>
									Use a backup code instead
								</Button>
							</div>
						</form>
					</Form>
				) : (
					<Form {...backupCodeMethods}>
						<form
							method="post"
							className="flex flex-col items-stretch gap-4"
							onSubmit={onBackupCodeSubmit}
						>
							<FormField
								control={backupCodeMethods.control}
								name="code"
								render={({ field }) => (
									<FormItem asChild>
										<Field>
											<FormLabel>Backup code</FormLabel>
											<FormControl>
												<Input
													autoCapitalize="none"
													autoComplete="one-time-code"
													placeholder="XXXXX-XXXXX"
													{...field}
													disabled={!hasHydrated || isBusy}
												/>
											</FormControl>
											<FormMessage />
										</Field>
									</FormItem>
								)}
							/>
							{backupCodeMethods.formState.errors.root && (
								<Alert variant="destructive">
									<AlertDescription>
										{backupCodeMethods.formState.errors.root.message}
									</AlertDescription>
								</Alert>
							)}
							<div className="flex flex-col gap-3">
								<Button
									loading={isVerifying}
									disabled={!hasHydrated || isBusy}
									type="submit"
								>
									Verify
								</Button>
								<Button
									disabled={!hasHydrated || isBusy}
									onClick={() => switchMode("totp")}
									type="button"
									variant="link"
								>
									Use an authenticator code instead
								</Button>
							</div>
						</form>
					</Form>
				)}
			</CardContent>
			<CardFooter className="flex flex-col gap-2 py-4 text-sm text-muted-foreground">
				{switchError && <p role="alert">{switchError}</p>}
				<Button
					type="button"
					variant="link"
					loading={isSwitching}
					disabled={!hasHydrated || isBusy}
					onClick={() => void switchAccount()}
				>
					{ended ? "Sign in again" : "Use a different account"}
				</Button>
			</CardFooter>
		</Card>
	);
}
