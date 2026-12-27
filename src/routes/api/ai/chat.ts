import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/ai/chat")({
	server: {
		handlers: {
			POST: () =>
				Response.json(
					{
						error: "gone",
						message:
							"The inherited chat is isolated. Use the product assistant.",
					},
					{ status: 410 },
				),
		},
	},
});
