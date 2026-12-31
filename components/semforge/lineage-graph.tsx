"use client";

const KIND_ORDER = [
	"source",
	"bronze",
	"stream",
	"mapping",
	"ontology",
	"staging",
	"silver",
	"intermediate",
	"gold",
	"column",
	"publication",
	"metric",
];

type GraphNode = { id: string; kind: string; label?: string; status?: string };
type GraphEdge = { from: string; to: string };

export function LineageGraph({
	nodes,
	edges,
	selected,
	onSelect,
	statuses,
}: {
	nodes: GraphNode[];
	edges: GraphEdge[];
	selected?: string | null;
	onSelect?: (id: string) => void;
	statuses?: Record<string, string>;
}) {
	const columns = KIND_ORDER.map((kind) => ({
		kind,
		nodes: nodes.filter((node) => node.kind === kind),
	})).filter((column) => column.nodes.length > 0);
	const width = Math.max(640, columns.length * 160);
	const height = Math.max(
		220,
		Math.max(...columns.map((column) => column.nodes.length), 1) * 56 + 40,
	);
	const positions = new Map<string, { x: number; y: number }>();
	columns.forEach((column, columnIndex) => {
		column.nodes.forEach((node, rowIndex) => {
			positions.set(node.id, {
				x: 80 + columnIndex * 150,
				y: 40 + rowIndex * 56,
			});
		});
	});

	if (nodes.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Construisez un brouillon pour voir le graphe.
			</p>
		);
	}

	return (
		<svg
			viewBox={`0 0 ${width} ${height}`}
			className="h-auto w-full rounded-md border border-border bg-background"
			role="img"
			aria-label="Lineage graph"
		>
			{edges.map((edge) => {
				const from = positions.get(edge.from);
				const to = positions.get(edge.to);
				if (!from || !to) return null;
				return (
					<line
						key={`${edge.from}-${edge.to}`}
						x1={from.x + 50}
						y1={from.y}
						x2={to.x - 50}
						y2={to.y}
						stroke="currentColor"
						strokeOpacity={0.3}
					/>
				);
			})}
			{nodes.map((node) => {
				const point = positions.get(node.id);
				if (!point) return null;
				const isSelected = selected === node.id;
				return (
					<g
						key={node.id}
						transform={`translate(${point.x - 50} ${point.y - 16})`}
						className="cursor-pointer"
						onClick={() => onSelect?.(node.id)}
					>
						<rect
							width={100}
							height={32}
							rx={6}
							className={
								isSelected ? "fill-primary" : "fill-muted stroke-border"
							}
							stroke="currentColor"
							strokeOpacity={0.2}
						/>
						<text
							x={50}
							y={20}
							textAnchor="middle"
							className={
								isSelected
									? "fill-primary-foreground text-[10px]"
									: "fill-foreground text-[10px]"
							}
						>
							{(node.label ?? node.id).slice(0, 14)}
							{statuses?.[node.id] ? ` · ${statuses[node.id]}` : ""}
						</text>
					</g>
				);
			})}
		</svg>
	);
}
