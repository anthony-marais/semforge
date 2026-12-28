"use client";

import {
	DatabaseIcon,
	GaugeIcon,
	LayersIcon,
	TableIcon,
	WavesIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	collectLineage,
	kindLabel,
	layoutMedallion,
	type MedallionEdge,
	type MedallionNode,
} from "@/lib/semforge/medallion-graph";
import { cn } from "@/lib/utils";

const NODE_WIDTH = 156;
const NODE_HEIGHT = 52;
const COLUMN_WIDTH = 176;

function KindIcon({ kind }: { kind: string }) {
	if (kind === "stream") return <WavesIcon className="size-3.5" />;
	if (kind === "staging") return <TableIcon className="size-3.5" />;
	if (kind === "intermediate") return <LayersIcon className="size-3.5" />;
	if (kind === "gold") return <DatabaseIcon className="size-3.5" />;
	if (kind === "metric") return <GaugeIcon className="size-3.5" />;
	return <TableIcon className="size-3.5" />;
}

function statusTone(status?: string) {
	if (status === "fail") return "bg-destructive";
	if (status === "success") return "bg-emerald-500";
	return "bg-muted-foreground/50";
}

export function MedallionDag({
	nodes,
	edges,
	selected,
	statuses,
	query,
	onSelect,
}: {
	nodes: MedallionNode[];
	edges: MedallionEdge[];
	selected?: string | null;
	statuses?: Record<string, string>;
	query?: string;
	onSelect?: (id: string) => void;
}) {
	const viewportRef = useRef<HTMLDivElement>(null);
	const [scale, setScale] = useState(0.85);
	const [offset, setOffset] = useState({ x: 12, y: 10 });
	const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
		null,
	);
	const userAdjusted = useRef(false);
	const layout = useMemo(() => layoutMedallion(nodes), [nodes]);
	const lineage = useMemo(
		() => (selected ? collectLineage(selected, edges) : null),
		[edges, selected],
	);
	const needle = query?.trim().toLowerCase() ?? "";

	const fit = () => {
		const viewport = viewportRef.current;
		if (!viewport || viewport.clientWidth < 40 || viewport.clientHeight < 40) {
			return;
		}
		const fitted = Math.min(
			1.05,
			Math.min(
				(viewport.clientWidth - 24) / layout.width,
				(viewport.clientHeight - 24) / layout.height,
			),
		);
		const nextScale = Math.max(0.62, fitted);
		userAdjusted.current = false;
		setScale(nextScale);
		setOffset({
			x: Math.max(8, (viewport.clientWidth - layout.width * nextScale) / 2),
			y: Math.max(8, (viewport.clientHeight - layout.height * nextScale) / 2),
		});
	};

	useEffect(() => {
		const viewport = viewportRef.current;
		if (!viewport || nodes.length === 0) return;
		userAdjusted.current = false;
		const applyFit = () => {
			if (userAdjusted.current) return;
			if (viewport.clientWidth < 40 || viewport.clientHeight < 40) return;
			const fitted = Math.min(
				1.05,
				Math.min(
					(viewport.clientWidth - 24) / layout.width,
					(viewport.clientHeight - 24) / layout.height,
				),
			);
			const nextScale = Math.max(0.62, fitted);
			setScale(nextScale);
			setOffset({
				x: Math.max(8, (viewport.clientWidth - layout.width * nextScale) / 2),
				y: Math.max(8, (viewport.clientHeight - layout.height * nextScale) / 2),
			});
		};
		applyFit();
		const observer = new ResizeObserver(applyFit);
		observer.observe(viewport);
		return () => observer.disconnect();
	}, [layout.height, layout.width, nodes.length]);

	useEffect(() => {
		const viewport = viewportRef.current;
		if (!viewport) return;
		const onWheel = (event: WheelEvent) => {
			event.preventDefault();
			userAdjusted.current = true;
			const factor = event.deltaY > 0 ? 0.92 : 1.08;
			setScale((current) => Math.min(1.8, Math.max(0.35, current * factor)));
		};
		viewport.addEventListener("wheel", onWheel, { passive: false });
		return () => viewport.removeEventListener("wheel", onWheel);
	}, []);

	if (nodes.length === 0) {
		return (
			<div className="flex h-full min-h-72 items-center justify-center rounded-md border border-dashed border-border text-sm text-muted-foreground">
				Construisez un brouillon pour dessiner le graphe du médaillon.
			</div>
		);
	}

	return (
		<div className="flex h-full min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-md border border-border bg-background">
			<div className="flex items-center justify-between gap-2 border-b border-border px-2 py-1.5">
				<p className="truncate text-xs text-muted-foreground">
					Bronze → staging → Silver → Gold → metrics
				</p>
				<div className="flex gap-1">
					<Button
						size="sm"
						variant="ghost"
						onClick={() => {
							userAdjusted.current = true;
							setScale((current) => Math.max(0.35, current - 0.1));
						}}
					>
						−
					</Button>
					<Button
						size="sm"
						variant="ghost"
						onClick={() => {
							userAdjusted.current = true;
							setScale((current) => Math.min(1.8, current + 0.1));
						}}
					>
						+
					</Button>
					<Button size="sm" variant="ghost" onClick={fit}>
						Ajuster
					</Button>
				</div>
			</div>
			<div
				ref={viewportRef}
				className="relative min-h-0 flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
				onPointerDown={(event) => {
					if (event.button !== 0) return;
					userAdjusted.current = true;
					drag.current = {
						x: event.clientX,
						y: event.clientY,
						ox: offset.x,
						oy: offset.y,
					};
					event.currentTarget.setPointerCapture(event.pointerId);
				}}
				onPointerMove={(event) => {
					if (!drag.current) return;
					setOffset({
						x: drag.current.ox + (event.clientX - drag.current.x),
						y: drag.current.oy + (event.clientY - drag.current.y),
					});
				}}
				onPointerUp={() => {
					drag.current = null;
				}}
			>
				<div
					className="absolute origin-top-left"
					style={{
						width: layout.width,
						height: layout.height,
						transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
					}}
				>
					{layout.columns.map((column, index) => (
						<p
							key={column.kind}
							className="absolute text-[10px] font-medium tracking-wide text-muted-foreground uppercase"
							style={{ left: 20 + index * COLUMN_WIDTH, top: 6 }}
						>
							{kindLabel(column.kind)}
						</p>
					))}
					<svg
						className="absolute inset-0"
						width={layout.width}
						height={layout.height}
						aria-hidden
					>
						{edges.map((edge) => {
							const from = layout.positions.get(edge.from);
							const to = layout.positions.get(edge.to);
							if (!from || !to) return null;
							const related =
								!selected ||
								edge.from === selected ||
								edge.to === selected ||
								Boolean(
									lineage &&
									(lineage.upstream.has(edge.from) ||
										lineage.downstream.has(edge.to) ||
										edge.from === selected ||
										edge.to === selected),
								);
							const x1 = from.x + NODE_WIDTH;
							const y1 = from.y + NODE_HEIGHT / 2;
							const x2 = to.x;
							const y2 = to.y + NODE_HEIGHT / 2;
							const mid = (x1 + x2) / 2;
							return (
								<path
									key={`${edge.from}-${edge.to}`}
									d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
									fill="none"
									stroke="currentColor"
									strokeOpacity={related ? 0.45 : 0.12}
									strokeWidth={related && selected ? 1.6 : 1}
								/>
							);
						})}
					</svg>
					{nodes.map((node) => {
						const point = layout.positions.get(node.id);
						if (!point) return null;
						const isSelected = selected === node.id;
						const inLineage = Boolean(
							lineage &&
							(lineage.upstream.has(node.id) ||
								lineage.downstream.has(node.id)),
						);
						const matches =
							!needle ||
							node.id.toLowerCase().includes(needle) ||
							(node.label ?? "").toLowerCase().includes(needle);
						return (
							<button
								key={node.id}
								type="button"
								onPointerDown={(event) => event.stopPropagation()}
								onClick={() => onSelect?.(node.id)}
								className={cn(
									"absolute flex flex-col justify-center rounded-md border px-2.5 text-left shadow-sm",
									isSelected
										? "border-[var(--signal)] bg-primary text-primary-foreground"
										: inLineage
											? "border-border bg-muted"
											: "border-border bg-card",
									!matches && "opacity-30",
									selected && !isSelected && !inLineage && "opacity-40",
								)}
								style={{
									left: point.x,
									top: point.y,
									width: NODE_WIDTH,
									height: NODE_HEIGHT,
								}}
							>
								<span className="flex items-center gap-1.5 text-[10px] uppercase opacity-80">
									<KindIcon kind={node.kind} />
									{kindLabel(node.kind)}
									<span
										className={cn(
											"ml-auto size-1.5 rounded-full",
											statusTone(statuses?.[node.id]),
										)}
									/>
								</span>
								<span className="truncate text-xs font-medium">
									{node.label ?? node.id}
								</span>
							</button>
						);
					})}
				</div>
			</div>
		</div>
	);
}
