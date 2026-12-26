import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const smokeSiteDir = fileURLToPath(new URL("../../e2e/site", import.meta.url));

export default defineConfig(({ mode }) => {
	const isSmokeBuild = mode === "e2e";
	if (isSmokeBuild) {
		// Vite ranks process env above env files, so drop any real value a shell or Bun loaded.
		for (const key of Object.keys(process.env)) {
			if (key.startsWith("VITE_")) delete process.env[key];
		}
	}

	return {
		envDir: isSmokeBuild ? smokeSiteDir : undefined,
		build: { outDir: isSmokeBuild ? "dist-e2e" : "dist" },
		resolve: {
			alias: {
				"@": fileURLToPath(new URL("./src", import.meta.url)),
			},
		},
		plugins: [
			cloudflare({
				viteEnvironment: { name: "ssr" },
				configPath: isSmokeBuild ? `${smokeSiteDir}/wrangler.jsonc` : undefined,
			}),
			tailwindcss(),
			tanstackStart(),
			viteReact(),
		],
	};
});
