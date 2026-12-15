import type { CreateFastifyContextOptions } from "@trpc/server/adapters/fastify";
import { db } from "../db/index.js";
import { validateSession } from "../services/auth.service.js";

export async function createContext({ req, res }: CreateFastifyContextOptions) {
	const authHeader = req.headers.authorization;
	let user = null;
	let sessionId: string | null = null;

	if (authHeader && authHeader.startsWith("Bearer ")) {
		const token = authHeader.split(" ")[1];
		if (token) {
			sessionId = token;
			user = await validateSession(token);
		}
	}

	return { req, res, db, user, sessionId };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
