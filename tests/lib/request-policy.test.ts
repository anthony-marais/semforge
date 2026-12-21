import { describe, expect, it, vi } from "vitest";

import type { SiteConfig } from "@/config/app.config";
import type { CorsConfig } from "@/config/auth.config";
import { applyRequestPolicy } from "@/src/request-policy";

const site: SiteConfig = {
	marketing: { enabled: true },
	saas: { enabled: true },
};
const cors: CorsConfig = {
	allowedOrigins: ["https://client.example.com"],
	allowedMethods: ["GET", "POST", "OPTIONS"],
	allowedHeaders: ["Authorization", "Content-Type"],
	maxAge: 600,
};

function request(path: string, init?: RequestInit): Request {
	return new Request(`https://app.example.com${path}`, init);
}

describe("TanStack request policy", () => {
	it("redirects only the disabled site section", async () => {
		const handle = vi.fn(async () => new Response("ok"));
		const marketingDisabled = {
			marketing: { enabled: false },
			saas: { enabled: true },
		};
		const saasDisabled = {
			marketing: { enabled: true },
			saas: { enabled: false },
		};

		for (const path of ["/docs/setup", "/robots.txt", "/sitemap.xml"]) {
			const marketing = await applyRequestPolicy(
				request(path),
				{ site: marketingDisabled, cors },
				handle,
			);
			expect(marketing.headers.get("Location")).toBe(
				"https://app.example.com/dashboard",
			);
		}
		const saas = await applyRequestPolicy(
			request("/dashboard/settings"),
			{ site: saasDisabled, cors },
			handle,
		);
		expect(saas.headers.get("Location")).toBe("https://app.example.com/");
		expect(handle).not.toHaveBeenCalled();
	});

	it("responds to allowed preflight requests and rejects other origins", async () => {
		const handle = vi.fn(async () => new Response("ok"));
		const allowed = await applyRequestPolicy(
			request("/api/trpc/user.get", {
				method: "OPTIONS",
				headers: {
					Origin: "https://client.example.com",
					"Access-Control-Request-Method": "POST",
					"Access-Control-Request-Headers": "content-type, Authorization",
				},
			}),
			{ site, cors },
			handle,
		);
		const blocked = await applyRequestPolicy(
			request("/api/trpc/user.get", {
				method: "OPTIONS",
				headers: {
					Origin: "https://other.example.com",
					"Access-Control-Request-Method": "POST",
				},
			}),
			{ site, cors },
			handle,
		);
		expect(allowed.status).toBe(204);
		expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe(
			"https://client.example.com",
		);
		expect(allowed.headers.get("Access-Control-Allow-Credentials")).toBe(
			"true",
		);
		expect(blocked.status).toBe(403);
		expect(blocked.headers.has("Access-Control-Allow-Origin")).toBe(false);
		expect(handle).not.toHaveBeenCalled();
	});

	it("rejects preflight methods and headers outside the configured allowlists", async () => {
		const handle = vi.fn(async () => new Response("ok"));
		for (const headers of [
			{ "Access-Control-Request-Method": "DELETE" },
			{
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "X-Not-Allowed",
			},
			{},
		]) {
			const response = await applyRequestPolicy(
				request("/api/trpc/user.get", {
					method: "OPTIONS",
					headers: { Origin: "https://client.example.com", ...headers },
				}),
				{ site, cors },
				handle,
			);
			expect(response.status).toBe(403);
			expect(response.headers.has("Access-Control-Allow-Origin")).toBe(false);
		}
		expect(handle).not.toHaveBeenCalled();
	});

	it("adds CORS and no-store to API responses without changing the body", async () => {
		const response = await applyRequestPolicy(
			request("/api/auth/get-session", {
				headers: { Origin: "https://client.example.com" },
			}),
			{ site, cors },
			async () => new Response("session", { headers: { Vary: "Accept" } }),
		);
		expect(await response.text()).toBe("session");
		expect(response.headers.get("Cache-Control")).toBe("private, no-store");
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
			"https://client.example.com",
		);
		expect(response.headers.get("Vary")).toBe("Accept, Origin");
	});
});
