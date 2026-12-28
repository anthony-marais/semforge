"use client";

import type * as React from "react";
import { toast } from "sonner";

import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { UserAvatarUpload } from "@/components/user/user-avatar-upload";

export function UserAvatarCard(): React.JSX.Element {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Photo de profil</CardTitle>
				<CardDescription>
					Choisissez une photo à afficher sur votre profil.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<UserAvatarUpload
					onError={() => {
						toast.error("La photo n’a pas pu être mise à jour");
					}}
					onSuccess={() => {
						toast.success("Photo de profil mise à jour");
					}}
				/>
			</CardContent>
		</Card>
	);
}
