import { formatMetricFigure } from "@/lib/semforge/format-metric";
import { cn } from "@/lib/utils";

export function MetricFigure({
	value,
	citation,
	unit,
	className,
	hideCitation = false,
}: {
	value: string;
	citation: string;
	unit?: string;
	className?: string;
	hideCitation?: boolean;
}) {
	const pretty = formatMetricFigure(value, unit);
	return (
		<div className={cn("space-y-1", className)}>
			<p className="metric-figure text-3xl font-medium whitespace-nowrap tabular-nums">
				{pretty}
			</p>
			{hideCitation ? null : (
				<p className="text-xs text-muted-foreground">{citation}</p>
			)}
		</div>
	);
}
