import { chromium } from "@playwright/test";

import { prisma } from "@/lib/db";
import { planeFor } from "@/lib/plane/client";
import { formatMetricFigure } from "@/lib/semforge/format-metric";
import { getBaseUrl } from "@/lib/utils";

type ReportVisual = {
	id: string;
	result: {
		rows: Array<{ period?: string; value: string; plan?: string }>;
		citation: { version: string; data_as_of?: string; quality?: string };
		unit?: string;
	};
};

type ReportPayload = {
	visuals: ReportVisual[];
};

function cookieList(header: string, origin: string) {
	return header
		.split(";")
		.map((part) => part.trim())
		.filter(Boolean)
		.map((part) => {
			const index = part.indexOf("=");
			return {
				name: part.slice(0, index),
				value: part.slice(index + 1),
				url: origin,
			};
		});
}

export async function loadSignedReport(input: {
	organizationId: string;
	userId: string;
	role: string;
	from: string;
	to: string;
	domain?: string;
}): Promise<ReportPayload> {
	const plane = await planeFor({
		organizationId: input.organizationId,
		userId: input.userId,
		role: input.role,
	});
	const reports = await plane.request<Array<{ id: string; domain: string }>>(
		"GET",
		"/v1/reports",
	);
	const selected = input.domain
		? reports.find((item) => item.domain === input.domain)
		: reports.length === 1
			? reports[0]
			: undefined;
	if (!selected) {
		throw new Error("domain required");
	}
	return plane.request<ReportPayload>(
		"POST",
		`/v1/reports/${selected.id}/data`,
		{
			period: { from: input.from, to: input.to },
			target: "live",
			domain: selected.domain,
		},
	);
}

export function reportPrintHtml(
	report: ReportPayload,
	from: string,
	to: string,
): string {
	const citation = report.visuals[0]?.result.citation;
	const cards = report.visuals
		.map((visual) => {
			const unit = visual.result.unit;
			const rows = visual.result.rows
				.map((row) => {
					const pretty = formatMetricFigure(row.value, unit);
					return `<p>${row.period ?? `${from} → ${to}`}${row.plan ? ` · ${row.plan}` : ""}</p><p class="figure">${pretty}</p>`;
				})
				.join("");
			return `<section><h2>${visual.id}</h2>${rows}</section>`;
		})
		.join("");
	return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Signed report</title>
<style>
body { font-family: sans-serif; color: #111428; background: #f5f6fc; padding: 24px; }
h1 { font-size: 22px; }
h2 { font-size: 16px; margin-bottom: 4px; }
.figure { font-size: 28px; font-variant-numeric: tabular-nums; margin: 0 0 12px; }
.meta { font-size: 12px; color: #555; }
</style>
</head>
<body>
<h1>Semforge signed report</h1>
<p>${from} → ${to}</p>
${cards}
<p class="meta">Citation ${citation?.version ?? "—"} · as of ${citation?.data_as_of ?? "—"} · quality ${citation?.quality ?? "—"}</p>
</body>
</html>`;
}

export async function renderReportPdf(input: {
	cookieHeader: string;
	from: string;
	to: string;
	html: string;
}): Promise<Buffer> {
	const origin = getBaseUrl().replace(/\/$/, "");
	const browser = await chromium.launch({ headless: true });
	try {
		const context = await browser.newContext();
		if (input.cookieHeader) {
			await context.addCookies(cookieList(input.cookieHeader, origin));
		}
		const page = await context.newPage();
		const printUrl = `${origin}/dashboard/reports/print?from=${encodeURIComponent(input.from)}&to=${encodeURIComponent(input.to)}`;
		try {
			await page.goto(printUrl, { waitUntil: "networkidle", timeout: 20000 });
			await page.waitForSelector('[data-report-ready="true"]', {
				timeout: 15000,
			});
		} catch {
			await page.setContent(input.html, { waitUntil: "load" });
		}
		const pdf = await page.pdf({ format: "A4", printBackground: true });
		return Buffer.from(pdf);
	} finally {
		await browser.close();
	}
}

export async function orgActor(organizationId: string) {
	const membership = await prisma.member.findFirst({
		where: { organizationId, role: { in: ["owner", "admin"] } },
		orderBy: { createdAt: "asc" },
	});
	return membership;
}
