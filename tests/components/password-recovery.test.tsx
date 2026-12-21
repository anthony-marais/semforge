import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ForgotPasswordCard } from "@/components/auth/forgot-password-card";
import { ResetPasswordCard } from "@/components/auth/reset-password-card";

const state = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("@/components/routing/link", () => ({
	default: ({ children, ...props }: React.ComponentProps<"a">) => (
		<a {...props}>{children}</a>
	),
}));

vi.mock("@/hooks/use-app-navigation", () => ({
	useSearchParams: () => state.params,
}));
vi.mock("@/lib/auth/client", () => ({ authClient: {} }));

describe("password recovery destinations", { concurrent: false }, () => {
	it("preserves the destination on the forgot-password return link", () => {
		state.params = new URLSearchParams({
			redirectTo: "/dashboard/settings?tab=security",
			token: "old-token",
		});
		const markup = renderToStaticMarkup(<ForgotPasswordCard />);
		expect(markup).toContain(
			"/auth/sign-in?redirectTo=%2Fdashboard%2Fsettings%3Ftab%3Dsecurity",
		);
		expect(markup).not.toContain("old-token");
	});
	it("keeps invitation context when requesting a replacement reset link", () => {
		const id = "10000000-0000-4000-8000-000000000001";
		state.params = new URLSearchParams({
			invitationId: id,
			error: "INVALID_TOKEN",
			token: "spent-token",
		});
		const markup = renderToStaticMarkup(<ResetPasswordCard />);
		expect(markup).toContain("Request a new reset link");
		expect(markup).toContain(`invitationId=${id}`);
		expect(markup).toContain("/auth/forgot-password?redirectTo=");
		expect(markup).not.toContain("spent-token");
		expect(markup).not.toContain('href="/auth/sign-in"');
		expect(markup).not.toContain('type="password"');
	});
	it("does not offer an unusable form without a reset token", () => {
		state.params = new URLSearchParams({ redirectTo: "https://evil.example" });
		const markup = renderToStaticMarkup(<ResetPasswordCard />);
		expect(markup).toContain("This reset link is invalid");
		expect(markup).toContain("/auth/forgot-password?redirectTo=%2Fdashboard");
		expect(markup).not.toContain("evil.example");
	});
});
