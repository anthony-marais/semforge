export const MEDALLION_KINDS = [
	"stream",
	"staging",
	"intermediate",
	"gold",
	"metric",
] as const;

export type MedallionKind = (typeof MEDALLION_KINDS)[number];

export type MedallionNode = {
	id: string;
	kind: string;
	label?: string;
};

export type MedallionEdge = {
	from: string;
	to: string;
};

export function kindLabel(kind: string): string {
	if (kind === "stream") return "Bronze";
	if (kind === "staging") return "Staging";
	if (kind === "intermediate") return "Silver";
	if (kind === "gold") return "Gold";
	if (kind === "metric") return "Métrique";
	return kind;
}

export function collectLineage(
	nodeId: string,
	edges: MedallionEdge[],
): { upstream: Set<string>; downstream: Set<string> } {
	const incoming = new Map<string, string[]>();
	const outgoing = new Map<string, string[]>();
	for (const edge of edges) {
		const parents = incoming.get(edge.to) ?? [];
		parents.push(edge.from);
		incoming.set(edge.to, parents);
		const children = outgoing.get(edge.from) ?? [];
		children.push(edge.to);
		outgoing.set(edge.from, children);
	}

	const walk = (start: string, next: Map<string, string[]>) => {
		const seen = new Set<string>();
		const stack = [...(next.get(start) ?? [])];
		while (stack.length > 0) {
			const current = stack.pop();
			if (!current || seen.has(current)) continue;
			seen.add(current);
			stack.push(...(next.get(current) ?? []));
		}
		return seen;
	};

	return {
		upstream: walk(nodeId, incoming),
		downstream: walk(nodeId, outgoing),
	};
}

export function layoutMedallion(
	nodes: MedallionNode[],
	options?: { columnWidth?: number; rowHeight?: number; pad?: number },
): {
	positions: Map<string, { x: number; y: number }>;
	width: number;
	height: number;
	columns: Array<{ kind: string; nodes: MedallionNode[] }>;
} {
	const columnWidth = options?.columnWidth ?? 176;
	const rowHeight = options?.rowHeight ?? 68;
	const pad = options?.pad ?? 20;
	const known = new Set<string>(MEDALLION_KINDS);
	const extraKinds = [
		...new Set(
			nodes.map((node) => node.kind).filter((kind) => !known.has(kind)),
		),
	];
	const kinds = [...MEDALLION_KINDS, ...extraKinds];
	const columns = kinds
		.map((kind) => ({
			kind,
			nodes: nodes.filter((node) => node.kind === kind),
		}))
		.filter((column) => column.nodes.length > 0);

	const positions = new Map<string, { x: number; y: number }>();
	columns.forEach((column, columnIndex) => {
		column.nodes.forEach((node, rowIndex) => {
			positions.set(node.id, {
				x: pad + columnIndex * columnWidth,
				y: pad + 28 + rowIndex * rowHeight,
			});
		});
	});

	const maxRows = Math.max(...columns.map((column) => column.nodes.length), 1);
	return {
		positions,
		columns,
		width: pad * 2 + Math.max(columns.length, 1) * columnWidth,
		height: pad * 2 + 28 + maxRows * rowHeight,
	};
}
