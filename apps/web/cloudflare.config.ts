import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "septima-web",
		compatibilityDate: "2026-12-20",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "@tanstack/react-start/server-entry",
	},
});
