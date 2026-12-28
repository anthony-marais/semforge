import { describe, expect, it } from "vitest";

import { formatMetricFigure } from "@/lib/semforge/format-metric";
import { metricTitle } from "@/lib/semforge/metric-title";
import { periodLabel } from "@/lib/semforge/months";

describe("metricTitle", () => {
	it("translates compiler English labels", () => {
		expect(
			metricTitle("count_orders_backup_2024", "Count of orders_backup_2024"),
		).toBe("Nombre de orders backup 2024");
		expect(metricTitle("distinct_id", "Distinct orders_backup_2024")).toBe(
			"Distincts de orders backup 2024",
		);
		expect(metricTitle("sum_amount", "Sum of amount")).toBe("Somme de amount");
		expect(metricTitle("orders_backup_2024_count")).toBe(
			"Nombre de orders backup 2024",
		);
		expect(
			metricTitle("tmp_import_deals_distinct", "tmp import deals distinct"),
		).toBe("Distincts de tmp import deals");
	});
});

describe("formatMetricFigure", () => {
	it("keeps euro formatting and localizes counts", () => {
		expect(formatMetricFigure("16536.41", "EUR")).toBe("16 536,41 €");
		expect(formatMetricFigure("0", "count")).toBe("0");
	});
});

describe("periodLabel", () => {
	it("names a timeless period", () => {
		expect(periodLabel("all")).toBe("lot entier");
		expect(periodLabel("2026-03")).toBe("2026-03");
	});
});
