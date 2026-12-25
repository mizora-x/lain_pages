import { cloudflare } from "@cloudflare/vite-plugin";
import { build, defineConfig, type Plugin } from "vite";

// `import script from "./x.ts?browser"` bundles x.ts and its npm imports for the browser and
// returns the code as a string, so an admin page can inline it. The script then stays behind
// the same Access check as the page, with no separate asset to serve. Also used by Vitest.
export const browserScript = (): Plugin => ({
	name: "browser-script",
	enforce: "pre",
	async load(id) {
		if (!id.endsWith("?browser")) return;
		const input = id.slice(0, -"?browser".length);
		const result = await build({
			configFile: false,
			logLevel: "warn",
			build: { write: false, rolldownOptions: { input } },
		});
		if (!("output" in result)) throw new Error(`Unexpected build result for ${input}`);
		const [chunk] = result.output;
		for (const file of chunk.moduleIds) this.addWatchFile(file);
		// Keep a "</script>" inside a bundled string from closing the inline tag.
		const code = chunk.code.replaceAll("</script", "<\\/script");
		return `export default ${JSON.stringify(code)};`;
	},
});

export default defineConfig({
	plugins: [browserScript(), cloudflare()],
});
