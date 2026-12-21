import type { SiteConfig } from "@/config/app.config";
import type { CorsConfig } from "@/config/auth.config";

type RequestPolicyConfig = {
	site: SiteConfig;
	cors: CorsConfig;
};

function isSection(pathname: string, section: string): boolean {
	return pathname === section || pathname.startsWith(`${section}/`);
}

function isApiPath(pathname: string): boolean {
	return isSection(pathname, "/api") || isSection(pathname, "/storage");
}

function isMarketingPath(pathname: string): boolean {
	return (
		pathname === "/" ||
		[
			"/about",
			"/blog",
			"/careers",
			"/changelog",
			"/concepts",
			"/contact",
			"/design-partners",
			"/docs",
			"/fr",
			"/legal",
			"/og-image",
			"/pricing",
			"/robots.txt",
			"/saas",
			"/security",
			"/sitemap.xml",
		].some((section) => isSection(pathname, section))
	);
}

function isPrivatePath(pathname: string): boolean {
	return ["/dashboard", "/auth", "/api", "/storage", "/_serverFn"].some(
		(section) => isSection(pathname, section),
	);
}

function isAllowedOrigin(origin: string, cors: CorsConfig): boolean {
	return cors.allowedOrigins.some((allowedOrigin) =>
		allowedOrigin instanceof RegExp
			? allowedOrigin.test(origin)
			: allowedOrigin === origin,
	);
}

function isAllowedPreflight(request: Request, cors: CorsConfig): boolean {
	const method = request.headers.get("Access-Control-Request-Method");
	if (
		!method ||
		!cors.allowedMethods.some(
			(allowedMethod) => allowedMethod.toUpperCase() === method.toUpperCase(),
		)
	) {
		return false;
	}

	const requestedHeaders = request.headers.get(
		"Access-Control-Request-Headers",
	);
	if (!requestedHeaders) {
		return true;
	}

	const allowedHeaders = new Set(
		cors.allowedHeaders.map((header) => header.toLowerCase()),
	);
	return requestedHeaders.split(",").every((header) => {
		const normalizedHeader = header.trim().toLowerCase();
		return normalizedHeader !== "" && allowedHeaders.has(normalizedHeader);
	});
}

function addVaryOrigin(headers: Headers): void {
	const vary = headers.get("Vary");
	if (
		!vary?.split(",").some((value) => value.trim().toLowerCase() === "origin")
	) {
		headers.set("Vary", vary ? `${vary}, Origin` : "Origin");
	}
}

function addCorsHeaders(
	headers: Headers,
	origin: string,
	cors: CorsConfig,
): void {
	addVaryOrigin(headers);
	headers.set("Access-Control-Allow-Origin", origin);
	headers.set("Access-Control-Allow-Credentials", "true");
	headers.set("Access-Control-Allow-Methods", cors.allowedMethods.join(", "));
	headers.set("Access-Control-Allow-Headers", cors.allowedHeaders.join(", "));
	headers.set("Access-Control-Max-Age", String(cors.maxAge));
}

export async function applyRequestPolicy(
	request: Request,
	config: RequestPolicyConfig,
	handle: () => Response | Promise<Response>,
): Promise<Response> {
	const url = new URL(request.url);
	const { pathname } = url;

	if (request.method === "TRACE" || request.method === "TRACK") {
		return new Response(null, {
			status: 405,
			headers: { Allow: "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS" },
		});
	}

	if (
		isSection(pathname, "/auth") &&
		["password", "apiKey"].some((key) => url.searchParams.has(key))
	) {
		return new Response("Sensitive data must not be passed in URL parameters", {
			status: 400,
		});
	}

	if (!config.site.marketing.enabled && !config.site.saas.enabled) {
		return new Response("Both site sections are disabled", { status: 503 });
	}
	if (
		!config.site.saas.enabled &&
		(isSection(pathname, "/dashboard") || isSection(pathname, "/auth"))
	) {
		return Response.redirect(new URL("/", url), 307);
	}
	if (!config.site.marketing.enabled && isMarketingPath(pathname)) {
		return Response.redirect(new URL("/dashboard", url), 307);
	}

	const apiPath = isApiPath(pathname);
	const origin = apiPath ? request.headers.get("Origin") : null;
	const allowedOrigin = origin && isAllowedOrigin(origin, config.cors);
	if (apiPath && request.method === "OPTIONS" && origin) {
		if (!allowedOrigin || !isAllowedPreflight(request, config.cors)) {
			return new Response(null, { status: 403, headers: { Vary: "Origin" } });
		}
		const headers = new Headers();
		addCorsHeaders(headers, origin, config.cors);
		return new Response(null, { status: 204, headers });
	}

	const response = await handle();
	if (!isPrivatePath(pathname) && !origin) {
		return response;
	}

	const headers = new Headers(response.headers);
	if (isPrivatePath(pathname)) {
		headers.set("Cache-Control", "private, no-store");
	}
	if (origin) {
		addVaryOrigin(headers);
		if (allowedOrigin) {
			addCorsHeaders(headers, origin, config.cors);
		}
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}
