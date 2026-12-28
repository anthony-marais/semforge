"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/trpc/client";

type ConnectionRow = {
	id: string;
	name: string;
	last_load_at?: string | null;
	selected_stream_count?: number;
};

export function BronzeLoadCard() {
	const utils = trpc.useUtils();
	const connections = trpc.semforge.connections.useQuery(undefined, {
		retry: false,
		refetchInterval: (query) => {
			const rows = (query.state.data as ConnectionRow[] | undefined) ?? [];
			const waiting = rows.some(
				(row) => (row.selected_stream_count ?? 0) > 0 && !row.last_load_at,
			);
			return waiting ? 2000 : false;
		},
	});
	const load = trpc.semforge.loadConnection.useMutation({
		onSuccess: async () => {
			await utils.semforge.connections.invalidate();
			toast.success("Chargement Bronze lancé. Rien n’est publié.");
		},
		onError: (error) => toast.error(error.message),
	});
	const rows = (connections.data as ConnectionRow[] | undefined) ?? [];
	const pending = rows.filter(
		(row) => (row.selected_stream_count ?? 0) > 0 && !row.last_load_at,
	);
	const loaded = rows.some((row) => Boolean(row.last_load_at));

	if (connections.isPending) {
		return null;
	}

	if (loaded && pending.length === 0) {
		return (
			<Card>
				<CardHeader>
					<CardTitle>Bronze</CardTitle>
				</CardHeader>
				<CardContent className="text-sm text-muted-foreground">
					Les streams retenus sont chargés. Le médaillon peut construire.
				</CardContent>
			</Card>
		);
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle>Charger Bronze</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3 text-sm">
				<p className="text-muted-foreground">
					Le domaine est choisi. Chargez maintenant les streams retenus. dbt lit
					cette copie figée. Discovery n’en avait pas besoin.
				</p>
				{pending.length === 0 ? (
					<p className="text-muted-foreground">
						Aucune connexion découverte à charger.
					</p>
				) : (
					<div className="flex flex-wrap gap-2">
						{pending.map((connection) => (
							<Button
								key={connection.id}
								disabled={load.isPending}
								onClick={() => load.mutate({ id: connection.id })}
							>
								Charger {connection.name}
							</Button>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
