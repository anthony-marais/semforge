import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/organization/chatbot")({
	beforeLoad: () => {
		throw redirect({ to: "/dashboard" });
	},
});
