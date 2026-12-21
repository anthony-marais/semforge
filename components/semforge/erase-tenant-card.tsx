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
				<CardTitle>Erase tenant data</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				<p className="text-sm text-muted-foreground">
					Type {slug ?? "the organization slug"} to erase Gold schemas and mark
					the plane tenant as erased.
				</p>
				<Input
					value={confirm}
					onChange={(e) => setConfirm(e.target.value)}
					placeholder={slug ?? "organization slug"}
				/>
				<Button
					variant="destructive"
					onClick={() => erase.mutate({ confirm })}
					disabled={erase.isPending || !confirm}
				>
					Erase tenant
				</Button>
			</CardContent>
		</Card>
	);
}
