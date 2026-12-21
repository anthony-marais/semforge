import { compile } from "@mdx-js/mdx";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import { describe, expect, it } from "vitest";

function compileToml(frontmatter: string) {
	return compile(`+++\n${frontmatter}\n+++\n# Documentation\n`, {
		remarkPlugins: [
			[remarkFrontmatter, ["yaml", "toml"]],
			remarkMdxFrontmatter,
		],
	});
}

describe("MDX TOML dependency safety", () => {
	it("still compiles ordinary TOML frontmatter through the MDX plugin", async () => {
		const result = await compileToml(
			'title = "TOML documentation"\ncount = 42\npublished = true',
		);
		expect(String(result)).toContain('"title": "TOML documentation"');
		expect(String(result)).toContain('"count": 42');
		expect(String(result)).toContain('"published": true');
	});

	it("rejects unsafe integers instead of silently changing their values", async () => {
		await expect(compileToml("count = 9007199254740993")).rejects.toThrow();
	});

	it("rejects a prototype-pollution payload without modifying Object.prototype", async () => {
		const payload = [
			'"b.c" = 1979-05-27T07:32:00Z',
			`[['"b']]`,
			'["b.c"]',
			'__proto__.__proto__.mdxTomlPolluted = "yes"',
		].join("\n");

		await expect(compileToml(payload)).rejects.toThrow();
		expect(Object.hasOwn(Object.prototype, "mdxTomlPolluted")).toBe(false);
	});
});
