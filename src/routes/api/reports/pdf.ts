import { createFileRoute } from "@tanstack/react-router";

import {
	assertUserIsOrgMemberForHeaders,
	getSessionForHeaders,
} from "@/lib/auth/request";
import {
	loadSignedReport,
	renderReportPdf,
	reportPrintHtml,
} from "@/lib/semforge/report-pdf";

export const Route = createFileRoute("/api/reports/pdf")({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const session = await getSessionForHeaders(request.headers);
				if (!session) {
					return Response.json({ ok: false }, { status: 401 });
				}
				const organizationId = session.session.activeOrganizationId;
				if (!organizationId) {
					return Response.json({ ok: false }, { status: 400 });
				}
				const membership = await assertUserIsOrgMemberForHeaders(
					organizationId,
					session.user.id,
					request.headers,
				);
				const url = new URL(request.url);
				const from = url.searchParams.get("from") ?? "2025-03";
				const to = url.searchParams.get("to") ?? from;
				const domain = url.searchParams.get("domain") ?? undefined;
				const report = await loadSignedReport({
					organizationId,
					userId: session.user.id,
					role: membership.membership.role,
					from,
					to,
					domain,
				});
				const pdf = await renderReportPdf({
					cookieHeader: request.headers.get("cookie") ?? "",
					from,
					to,
					html: reportPrintHtml(report, from, to),
				});
				return new Response(Uint8Array.from(pdf), {
					headers: {
						"Content-Type": "application/pdf",
						"Content-Disposition": `attachment; filename="signed-report-${from}.pdf"`,
					},
				});
			},
		},
	},
});
