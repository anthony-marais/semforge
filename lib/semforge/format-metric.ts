export function formatMetricFigure(value: string, unit?: string): string {
	if (unit === "EUR") {
		return `${Number(value).toLocaleString("fr-FR", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		})} €`;
	}
	return value;
}
