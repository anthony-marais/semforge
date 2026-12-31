import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/resend";
import { logger } from "@/lib/logger";
import { planeFor } from "@/lib/plane/client";
import {
	loadSignedReport,
	orgActor,
	renderReportPdf,
	reportPrintHtml,
} from "@/lib/semforge/report-pdf";
import { getBaseUrl } from "@/lib/utils";

type QueryResult = {
	rows: Array<{ period?: string; value: string }>;
};

function crossed(value: number, operator: string, threshold: number): boolean {
	if (operator === "gt") return value > threshold;
	if (operator === "gte") return value >= threshold;
	if (operator === "lt") return value < threshold;
	if (operator === "lte") return value <= threshold;
	if (operator === "eq") return value === threshold;
	return false;
}

export async function handleBuildPublished(input: {
	organizationId: string;
	batchId: string;
}): Promise<void> {
	const organization = await prisma.organization.findUnique({
		where: { id: input.organizationId },
		include: { members: { select: { userId: true, role: true } } },
	});
	if (!organization) return;
	const actor = await orgActor(organization.id);
	if (!actor) return;

	const plane = await planeFor({
		organizationId: organization.id,
		userId: actor.userId,
		role: actor.role,
	});

	const rules = await prisma.metricThresholdRule.findMany({
		where: { organizationId: organization.id },
	});
	const catalog = await plane.request<
		Array<{ name: string; signed?: boolean; domain?: string }>
	>("GET", "/v1/metrics");
	for (const rule of rules) {
		if (rule.lastBatchId === input.batchId) continue;
		try {
			const match = catalog.find((item) => item.name === rule.metric);
			const result = await plane.request<QueryResult>(
				"POST",
				"/v1/metrics/query",
				{
					metric: rule.metric,
					domain: match?.domain,
					period: { from: rule.period, to: rule.period },
					target: "live",
				},
			);
			const value = Number(result.rows[0]?.value ?? Number.NaN);
			const threshold = Number(rule.threshold);
			if (Number.isFinite(value) && crossed(value, rule.operator, threshold)) {
				await prisma.notification.createMany({
					data: organization.members.map((member) => ({
						userId: member.userId,
						type: "metric.threshold",
						title: "Metric threshold crossed",
						message: `A signed ${rule.metric} rule was crossed for ${rule.period}. Open the report to inspect the figure.`,
						actionUrl: `/dashboard/reports?from=${rule.period}&to=${rule.period}`,
					})),
				});
			}
			await prisma.metricThresholdRule.update({
				where: { id: rule.id },
				data: { lastBatchId: input.batchId },
			});
		} catch (error) {
			logger.error(
				{ error, ruleId: rule.id, organizationId: organization.id },
				"Threshold evaluation failed",
			);
		}
	}

	const subscriptions = await prisma.reportSubscription.findMany({
		where: { organizationId: organization.id },
	});
	if (subscriptions.length === 0) return;

	const metrics = await plane.request<
		Array<{ name: string; signed?: boolean; domain?: string }>
	>("GET", "/v1/metrics");
	const signed = metrics.find((item) => item.signed);
	const series = signed
		? await plane.request<QueryResult>("POST", "/v1/metrics/query", {
				metric: signed.name,
				domain: signed.domain,
				target: "live",
			})
		: { rows: [] };
	const period = series.rows.at(-1)?.period ?? "all";
	const reportUrl = `${getBaseUrl().replace(/\/$/, "")}/dashboard/reports?from=${period}&to=${period}`;
	let pdf: Buffer | undefined;
	try {
		const report = await loadSignedReport({
			organizationId: organization.id,
			userId: actor.userId,
			role: actor.role,
			from: period,
			to: period,
			domain: signed?.domain,
		});
		pdf = await renderReportPdf({
			cookieHeader: "",
			from: period,
			to: period,
			html: reportPrintHtml(report, period, period),
		});
	} catch (error) {
		logger.error(
			{ error, organizationId: organization.id },
			"Report PDF failed",
		);
	}

	const text = `A signed report is available.\n${reportUrl}\nOpen the link to view the cited figures.`;
	for (const subscription of subscriptions) {
		try {
			await sendEmail({
				recipient: subscription.email,
				subject: "Signed report published",
				text,
				html: `<p>A signed report is available.</p><p><a href="${reportUrl}">Open the report</a></p><p>Open the link to view the cited figures.</p>`,
				attachments: pdf
					? [{ filename: "signed-report.pdf", content: pdf }]
					: undefined,
			});
		} catch (error) {
			logger.error(
				{ error, email: subscription.email },
				"Report subscription email failed",
			);
		}
	}
}
