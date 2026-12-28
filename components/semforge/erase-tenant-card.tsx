"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/trpc/client";

export function EraseTenantCard({ slug }: { slug?: string | null }) {
	const [confirm, setConfirm] = useState("");
	const erase = trpc.semforge.eraseTenant.useMutation();
	return (
		<Card className="mt-6">
			<CardHeader>
				<CardTitle>Effacer les données du tenant</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				<p className="text-sm text-muted-foreground">
					Saisissez {slug ?? "le slug de l’organisation"} pour effacer les
					schémas Gold et marquer le tenant du plan comme effacé.
				</p>
				<Input
					value={confirm}
					onChange={(e) => setConfirm(e.target.value)}
					placeholder={slug ?? "slug de l’organisation"}
				/>
				<Button
					variant="destructive"
					onClick={() => erase.mutate({ confirm })}
					disabled={erase.isPending || !confirm}
				>
					Effacer le tenant
				</Button>
			</CardContent>
		</Card>
	);
}
