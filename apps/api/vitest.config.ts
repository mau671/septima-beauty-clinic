import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

// El primer request paga el arranque de workerd con los bindings de
// cloudflare.config.ts, así que el timeout por defecto de 5s no alcanza.
export default defineConfig({
	test: { testTimeout: 60_000 },
	plugins: [cloudflareTest({ config: true })],
});
