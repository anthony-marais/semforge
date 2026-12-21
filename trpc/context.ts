export function createTRPCContext({ req }: { req: Request }) {
	const headers = req.headers;

	return {
		headers,
		userAgent: headers.get("user-agent"),
		ip: headers.get("x-forwarded-for") || headers.get("x-real-ip"),
		requestId: headers.get("x-request-id"),
	};
}

export type Context = ReturnType<typeof createTRPCContext>;
