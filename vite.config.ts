import contentCollectionsPlugin from "@content-collections/vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
	server: { port: 3000, allowedHosts: ["localhost", "host.docker.internal"] },
	envPrefix: ["VITE_", "NEXT_PUBLIC_"],
	// Fumadocs imports component CSS that Node cannot load when SSR-externalized.
	ssr: { noExternal: ["fumadocs-ui"] },
	resolve: { tsconfigPaths: true },
	css: { postcss: { plugins: [] } },
	plugins: [
		contentCollectionsPlugin(),
		tanstackStart(),
		nitro({
			preset:
				process.env.NITRO_PRESET ??
				(process.env.VERCEL ? undefined : "node-server"),
			vercel: { functions: { runtime: "nodejs22.x" } },
		}),
		tailwindcss(),
		react(),
	],
});
