"use client";

import NiceModal from "@ebay/nice-modal-react";
import { KeyRoundIcon, ShieldCheck, ShieldCheckIcon } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { RegenerateBackupCodesModal } from "@/components/user/regenerate-backup-codes-modal";
import { TwoFactorModal } from "@/components/user/two-factor-modal";
import { useSession } from "@/hooks/use-session";
import { trpc } from "@/trpc/client";

export type TwoFactorCardProps = {
	hasCredentialAccount?: boolean;
};

export function TwoFactorCard({
	hasCredentialAccount,
}: TwoFactorCardProps): React.JSX.Element {
	const { user } = useSession();

	const { data: accounts, isLoading } = trpc.user.getAccounts.useQuery(
		undefined,
		{
			enabled: hasCredentialAccount === undefined,
		},
	);

	const isCredentialAccount =
		hasCredentialAccount ??
		accounts?.some((account) => account.providerId === "credential");

	if (isCredentialAccount === undefined && isLoading) {
		return <Skeleton className="h-[218px] w-full" />;
	}

	const handleShowTwoFactorModal = () => {
		void NiceModal.show(TwoFactorModal);
	};
	const handleShowRegenerateBackupCodesModal = () => {
		void NiceModal.show(RegenerateBackupCodesModal);
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle>Authentification à deux facteurs</CardTitle>
				<CardDescription>
					Ajoutez une méthode à deux facteurs pour protéger le compte.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{isCredentialAccount === false ? (
					<div className="flex flex-col items-start gap-4">
						<Alert>
							<KeyRoundIcon className="size-4 shrink-0" />
							<AlertDescription>
								L’authentification à deux facteurs exige un mot de passe.
								Définissez-en un, puis revenez ici pour terminer.
							</AlertDescription>
						</Alert>
						<Button
							type="button"
							variant="outline"
							onClick={() =>
								document
									.getElementById("set-password")
									?.scrollIntoView({ behavior: "smooth", block: "center" })
							}
						>
							Définir d’abord un mot de passe
						</Button>
					</div>
				) : user?.twoFactorEnabled ? (
					<div className="flex flex-col items-start gap-4">
						<Alert variant="success">
							<ShieldCheckIcon className="size-4 shrink-0 text-green-500" />
							<AlertDescription>
								L’authentification à deux facteurs est activée sur ce compte.
							</AlertDescription>
						</Alert>
						<div className="flex flex-wrap gap-2">
							<Button
								onClick={handleShowRegenerateBackupCodesModal}
								type="button"
								variant="outline"
							>
								Régénérer les codes de secours
							</Button>
							<Button
								onClick={handleShowTwoFactorModal}
								type="button"
								variant="default"
							>
								Désactiver l’authentification à deux facteurs
							</Button>
						</div>
					</div>
				) : (
					<div className="flex flex-col items-start gap-4">
						<Alert>
							<ShieldCheck className="size-4 shrink-0" />
							<AlertDescription>
								Protégez le compte avec une couche de sécurité supplémentaire.
							</AlertDescription>
						</Alert>
						<div className="flex justify-start">
							<Button
								type="button"
								variant="default"
								onClick={handleShowTwoFactorModal}
							>
								Configurer un nouveau facteur
							</Button>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
