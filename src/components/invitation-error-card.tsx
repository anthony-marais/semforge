import { AlertCircleIcon } from "lucide-react";

import Link from "@/components/routing/link";
import { buttonVariants } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { InvitationPageErrorKind } from "@/lib/auth/invitation-errors";

const invitationErrorContent = {
	invalid: {
		title: "Invitation no longer valid",
		description:
			"This invitation has expired, was canceled or has already been used.",
	},
	"verification-required": {
		title: "Verify your email first",
		description:
			"Please verify your email address, then open this invitation again.",
	},
	"organization-unavailable": {
		title: "Organization unavailable",
		description: "The organization for this invitation is no longer available.",
	},
	"inviter-unavailable": {
		title: "Invitation no longer valid",
		description:
			"The person who invited you is no longer a member of this organization.",
	},
	"wrong-recipient": {
		title: "Wrong account",
		description:
			"This invitation was sent to a different email address. Sign in with the invited address and open the link again.",
	},
} satisfies Record<
	Exclude<InvitationPageErrorKind, "unknown">,
	{ title: string; description: string }
>;

export function InvitationErrorCard({
	kind,
	currentEmail,
}: {
	kind: Exclude<InvitationPageErrorKind, "unknown">;
	currentEmail?: string;
}) {
	const content = invitationErrorContent[kind];
	return (
		<Card className="w-full border-transparent px-4 py-8 dark:border-border">
			<CardHeader>
				<div className="flex items-center gap-2">
					<AlertCircleIcon className="size-5 text-destructive" />
					<CardTitle className="text-base lg:text-lg">
						<h1>{content.title}</h1>
					</CardTitle>
				</div>
				<CardDescription>{content.description}</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{kind === "wrong-recipient" && currentEmail && (
					<p className="text-sm text-muted-foreground">
						You are currently signed in as{" "}
						<span className="font-medium text-foreground">{currentEmail}</span>.
					</p>
				)}
				<Link
					className={buttonVariants({ className: "w-full" })}
					href="/dashboard"
				>
					Go to dashboard
				</Link>
			</CardContent>
		</Card>
	);
}
