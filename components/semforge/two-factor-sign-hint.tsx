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
				La 2FA est activée. Vous pouvez signer un domaine depuis le parcours.
			</p>
		);
	}
	return (
		<p className="rounded-md border border-border p-3 text-sm">
			La 2FA est requise pour signer un domaine
			{context.data.requiresTwoFactorToSign
				? " avant de publier un lot signé."
				: "."}
		</p>
	);
}
