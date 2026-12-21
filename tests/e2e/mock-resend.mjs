import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

// E2E-only receiver. Bind to loopback so the browser suite never sends real mail.
const port = Number(process.env.PLAYWRIGHT_EMAIL_PORT);
if (!Number.isInteger(port) || port < 1) {
	throw new Error("PLAYWRIGHT_EMAIL_PORT must be a valid port");
}

const messages = [];
const server = createServer(async (request, response) => {
	const url = new URL(request.url ?? "/", `http://127.0.0.1:${port}`);
	response.setHeader("content-type", "application/json");

	if (url.pathname === "/__health" && request.method === "GET") {
		response.end(JSON.stringify({ ok: true }));
		return;
	}
	if (url.pathname === "/__messages" && request.method === "GET") {
		response.end(JSON.stringify(messages));
		return;
	}
	if (url.pathname === "/__messages" && request.method === "DELETE") {
		messages.length = 0;
		response.end(JSON.stringify({ ok: true }));
		return;
	}
	if (url.pathname === "/emails" && request.method === "POST") {
		try {
			let body = "";
			for await (const chunk of request) {
				body += chunk;
				if (body.length > 2_000_000) throw new Error("Email too large");
			}
			messages.push(JSON.parse(body));
			response.end(JSON.stringify({ id: randomUUID() }));
		} catch {
			response.writeHead(400);
			response.end(JSON.stringify({ error: "Invalid email payload" }));
		}
		return;
	}

	response.writeHead(404);
	response.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, "127.0.0.1");
