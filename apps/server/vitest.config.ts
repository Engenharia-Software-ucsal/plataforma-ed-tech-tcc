import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// O Postgres em memória (PGlite) demora a subir quando todos os testes rodam juntos.
		hookTimeout: 60_000,
		// Cada arquivo abre o seu: um por núcleo do processador estoura a memória de um PC comum.
		maxWorkers: 3,
		minWorkers: 1,
		env: {
			DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/test",
			GOOGLE_SERVER_CLIENT_ID: "mock-id",
			GOOGLE_CLIENT_SECRET: "mock-secret",
		},
		coverage: {
			provider: "v8",
			reporter: ["text", "json-summary", "lcov"],
		},
	},
});
