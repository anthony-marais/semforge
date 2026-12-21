import { createFileRoute, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/$")({
	beforeLoad: () => {
		throw notFound();
	},
});
