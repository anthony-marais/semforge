import { createFileRoute } from "@tanstack/react-router";
import sharp from "sharp";

import { appConfig } from "@/config/app.config";

function escapeXml(value: string): string {
	return value.replace(
		/[&<>"']/g,
		(character) =>
			({
				"&": "&amp;",
				"<": "&lt;",
				">": "&gt;",
				'"': "&quot;",
				"'": "&apos;",
			})[character] ?? character,
	);
}

function wrapText(value: string, maxLength: number): string[] {
	const lines: string[] = [];
	for (const word of value.split(/\s+/)) {
		const last = lines.length - 1;
		if (last >= 0 && `${lines[last]} ${word}`.length <= maxLength) {
			lines[last] += ` ${word}`;
		} else {
			lines.push(word);
		}
	}
	return lines.slice(0, 3);
}

export const Route = createFileRoute("/og-image")({
	server: {
		handlers: {
			GET: async () => {
				const description = wrapText(appConfig.description, 48);
				const descriptionLines = description
					.map(
						(line, index) =>
							`<text x="600" y="${350 + index * 42}" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#c4c4c4">${escapeXml(line)}</text>`,
					)
					.join("");
				const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
					<rect width="1200" height="630" fill="#000"/>
					<rect x="24" y="24" width="1152" height="582" rx="16" fill="none" stroke="#3a3a3a" stroke-width="2"/>
					<text x="600" y="292" text-anchor="middle" font-family="Arial, sans-serif" font-size="72" font-weight="bold" fill="#f8f8f8">${escapeXml(appConfig.appName)}</text>
					${descriptionLines}
					<circle cx="24" cy="24" r="6" fill="#f8f8f8"/><circle cx="1176" cy="24" r="6" fill="#f8f8f8"/>
					<circle cx="24" cy="606" r="6" fill="#f8f8f8"/><circle cx="1176" cy="606" r="6" fill="#f8f8f8"/>
				</svg>`;
				const image = await sharp(Buffer.from(svg)).png().toBuffer();
				return new Response(new Uint8Array(image), {
					headers: {
						"Content-Type": "image/png",
						"Cache-Control": "public, max-age=86400",
					},
				});
			},
		},
	},
});
