"use client";

import { AlertCircleIcon } from "lucide-react";
import type * as React from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useSignOut } from "@/hooks/use-sign-out";

type BannedCardProps = {
	banReason?: string | null;
	banExpires?: Date | null;
};

export function BannedCard({
	banReason,
	banExpires,
}: BannedCardProps): React.JSX.Element {
	const { signOut: handleSignOut, isSigningOut } = useSignOut();

	return (
		<Card className="w-full border-transparent px-0 py-8 [--card-spacing:--spacing(8)] dark:border-border">
			<CardHeader>
				<CardTitle className="text-base lg:text-lg">
					Account Suspended
				</CardTitle>
				<CardDescription>
					Your account has been temporarily suspended.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-6">
				<Alert variant="destructive">
					<AlertCircleIcon className="h-4 w-4" />
					<AlertDescription>
						You cannot access the dashboard while your account is suspended.
					</AlertDescription>
				</Alert>

				<div className="space-y-4">
					<div>
						<p className="text-sm font-medium text-marketing-fg-muted">
							Reason for suspension:
						</p>
						<p className="text-sm text-marketing-fg">
							{banReason || "No reason provided"}
						</p>
					</div>

					{banExpires && (
						<div>
							<p className="text-sm font-medium text-marketing-fg-muted">
								Suspension expires:
							</p>
							<p className="text-sm text-marketing-fg">
								{new Date(banExpires).toLocaleDateString("en-US", {
									year: "numeric",
									month: "long",
									day: "numeric",
									hour: "2-digit",
									minute: "2-digit",
								})}
							</p>
						</div>
					)}
				</div>

				<div className="space-y-3">
					<p className="text-sm text-marketing-fg-muted">
						If you believe this is a mistake, please contact support.
					</p>
					<Button
						variant="outline"
						className="w-full"
						onClick={handleSignOut}
						loading={isSigningOut}
						disabled={isSigningOut}
						type="button"
					>
						Sign Out
					</Button>
				</div>
			</CardContent>
		</Card>
	);
}
