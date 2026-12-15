import "dotenv/config";
import { env } from "@busuucsal-v3/env/server";
import cors from "@fastify/cors";
import {
	type FastifyTRPCPluginOptions,
	fastifyTRPCPlugin,
} from "@trpc/server/adapters/fastify";
import Fastify from "fastify";
import { db, pool } from "./db/index.js";
import { scheduleTrashPurge } from "./services/notes/trash-purge.js";
import { createContext } from "./trpc/context.js";
import { loggableError } from "./trpc/errors.js";
import { type AppRouter, appRouter } from "./trpc/router.js";

export async function buildServer() {
	const server = Fastify({
		logger: true,
		routerOptions: {
			maxParamLength: 5000,
		},
	});

	// O app do celular não usa CORS. Só o Expo no navegador precisa, durante o desenvolvimento.
	await server.register(cors, { origin: env.NODE_ENV !== "production" });

	await server.register(fastifyTRPCPlugin, {
		prefix: "/trpc",
		trpcOptions: {
			router: appRouter,
			createContext,
			onError({ path, error }) {
				console.error(
					`Error in tRPC handler on path '${path}': [${error.code}] ${loggableError(error)}`,
				);
			},
		} satisfies FastifyTRPCPluginOptions<AppRouter>["trpcOptions"],
	});

	server.get("/", async () => {
		return { status: "ok" };
	});

	server.addHook("onClose", async () => {
		await pool.end();
	});

	return server;
}

const start = async () => {
	const server = await buildServer();
	const stopTrashPurge = scheduleTrashPurge(db, server.log);
	server.addHook("onClose", async () => stopTrashPurge());
	try {
		await server.listen({ port: env.PORT, host: "0.0.0.0" });
	} catch (err) {
		server.log.error(err);
		process.exit(1);
	}
};

if (process.env.NODE_ENV !== "test") {
	start();
}
