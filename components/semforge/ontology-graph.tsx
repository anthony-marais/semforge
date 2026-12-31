"use client";

const KIND_ORDER = [
	"source",
	"stream",
	"concept",
	"input",
	"domain",
	"pack",
] as const;

const KIND_TITLES: Record<(typeof KIND_ORDER)[number], string> = {
	source: "Sources",
	stream: "Streams",
	concept: "Concepts",
	input: "Entrées",
	domain: "Domaines",
	pack: "Domaines",
};

type GraphNode = { id: string; kind: string; label?: string };
type GraphEdge = { from: string; to: string };

export function OntologyGraph({
	nodes,
	edges,
	selected,
	onSelect,
}: {
	nodes: GraphNode[];
	edges: GraphEdge[];
	selected?: string | null;
	onSelect?: (id: string) => void;
}) {
	const columns = KIND_ORDER.map((kind) => ({
		kind,
		nodes: nodes.filter((node) => node.kind === kind),
	})).filter((column) => column.nodes.length > 0);
	const nodeWidth = 148;
	const columnGap = 188;
	const width = Math.max(860, columns.length * columnGap);
	const height = Math.max(
		280,
		Math.max(...columns.map((column) => column.nodes.length), 1) * 56 + 72,
	);
	const positions = new Map<string, { x: number; y: number }>();
	columns.forEach((column, columnIndex) => {
		column.nodes.forEach((node, rowIndex) => {
			positions.set(node.id, {
				x: 90 + columnIndex * columnGap,
				y: 68 + rowIndex * 56,
			});
		});
	});

	if (nodes.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				The domain graph appears here. After Bronze, mapping adds sources and
				streams.
			</p>
		);
	}

	return (
		<svg
			viewBox={`0 0 ${width} ${height}`}
			className="h-auto w-full rounded-md border border-border bg-background"
			role="img"
			aria-label="Ontology graph"
		>
			{columns.map((column, columnIndex) => (
				<text
					key={column.kind}
					x={90 + columnIndex * columnGap}
					y={28}
					textAnchor="middle"
					className="fill-muted-foreground text-[11px]"
				>
					{KIND_TITLES[column.kind]}
				</text>
			))}
			{edges.map((edge) => {
				const from = positions.get(edge.from);
				const to = positions.get(edge.to);
				if (!from || !to) return null;
				return (
					<line
						key={`${edge.from}-${edge.to}`}
						x1={from.x + nodeWidth / 2}
						y1={from.y}
						x2={to.x - nodeWidth / 2}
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
				const label = node.label ?? node.id;
				return (
					<g
						key={node.id}
						transform={`translate(${point.x - nodeWidth / 2} ${point.y - 16})`}
						className="cursor-pointer"
						onClick={() => onSelect?.(node.id)}
					>
						<title>{label}</title>
						<rect
							width={nodeWidth}
							height={32}
							rx={6}
							className={
								isSelected ? "fill-primary" : "fill-muted stroke-border"
							}
							stroke="currentColor"
							strokeOpacity={0.2}
						/>
						<text
							x={nodeWidth / 2}
							y={20}
							textAnchor="middle"
							className={
								isSelected
									? "fill-primary-foreground text-[10px]"
									: "fill-foreground text-[10px]"
							}
						>
							{label.length > 22 ? `${label.slice(0, 20)}…` : label}
						</text>
					</g>
				);
			})}
		</svg>
	);
}
