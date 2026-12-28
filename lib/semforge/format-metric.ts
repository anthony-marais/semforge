export function formatMetricFigure(value: string, unit?: string): string {
	if (unit === "EUR") {
		return `${Number(value).toLocaleString("fr-FR", {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		})} €`;
	}
	const amount = Number(value);
	if (!Number.isNaN(amount)) {
		return amount.toLocaleString("fr-FR", {
			maximumFractionDigits: unit === "count" ? 0 : 2,
		});
	}
	return value;
}
