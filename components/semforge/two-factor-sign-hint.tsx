"use client";

import { trpc } from "@/trpc/client";

export function TwoFactorSignHint() {
	const context = trpc.semforge.context.useQuery(undefined, { retry: false });
	if (!context.data?.canSign) {
		return null;
	}
	if (context.data.twoFactorEnabled) {
		return (
			<p className="rounded-md border border-border p-3 text-sm">
				2FA is enabled. You can sign a domain from Setup.
			</p>
		);
	}
	return (
		<p className="rounded-md border border-border p-3 text-sm">
			2FA required to sign a domain
			{context.data.requiresTwoFactorToSign
				? " before publishing a signed batch."
				: "."}
		</p>
	);
}
