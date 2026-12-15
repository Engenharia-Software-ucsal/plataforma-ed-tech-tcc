import { env } from "@busuucsal-v3/env/server";
import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";

const { Pool } = pkg;

import * as schema from "./schema/index.js";

export const pool = new Pool({
	connectionString: env.DATABASE_URL,
	keepAlive: true,
	connectionTimeoutMillis: 15_000,
	// O caminho até o banco às vezes trava por minutos: melhor um erro que dá para tentar de novo.
	query_timeout: 30_000,
});

// Sem isto, uma conexão parada que cai derruba o servidor inteiro. O pool abre outra sozinho.
pool.on("error", (error) => {
	console.error("[db] conexão perdida:", error.message);
});

export const db = drizzle(pool, { schema });
export type Database = typeof db;
