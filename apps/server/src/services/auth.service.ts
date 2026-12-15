import crypto from "node:crypto";
import { env } from "@busuucsal-v3/env/server";
import { eq } from "drizzle-orm";
import { OAuth2Client } from "google-auth-library";
import { db } from "../db/index.js";
import { sessions, users } from "../db/schema/index.js";
import {
	decryptToken,
	encryptToken,
	hashSessionId,
} from "../utils/token-crypto.js";

const client = new OAuth2Client(
	env.GOOGLE_SERVER_CLIENT_ID,
	env.GOOGLE_CLIENT_SECRET,
);

const ALLOWED_DOMAIN = "ucsal.edu.br";

export function toSafeUser<T extends { googleRefreshToken?: string | null }>(
	user: T,
): Omit<T, "googleRefreshToken"> {
	const { googleRefreshToken: _omit, ...safeUser } = user;
	return safeUser;
}

const usersWarned = new Set<string>();

/**
 * Lê o token do Google guardado no banco. Se a chave de criptografia mudou, ele fica
 * ilegível: devolve `null`, e o aluno continua logado, só sem sincronizar o Classroom.
 * O valor não é apagado, porque voltar a chave anterior o recupera.
 */
export function readRefreshToken(user: {
	id: string;
	googleRefreshToken: string | null;
}): string | null {
	if (!user.googleRefreshToken) return null;
	try {
		return decryptToken(user.googleRefreshToken);
	} catch {
		if (!usersWarned.has(user.id)) {
			usersWarned.add(user.id);
			console.warn(
				`[auth] token do Google ilegível para o usuário ${user.id}: a TOKEN_ENCRYPTION_KEY (ou o GOOGLE_CLIENT_SECRET) mudou?`,
			);
		}
		return null;
	}
}

export async function authenticateWithGoogle(
	code: string,
	fallbackIdToken?: string,
) {
	const isJwtIdToken = code.split(".").length === 3;
	let tokens: { id_token?: string | null; refresh_token?: string | null };

	if (isJwtIdToken) {
		tokens = { id_token: code, refresh_token: undefined };
	} else {
		try {
			tokens = (await client.getToken(code)).tokens;
		} catch (err) {
			if (fallbackIdToken) {
				tokens = { id_token: fallbackIdToken, refresh_token: undefined };
			} else {
				throw err;
			}
		}
	}

	if (!tokens.id_token) {
		throw new Error("MISSING_ID_TOKEN");
	}

	const ticket = await client.verifyIdToken({
		idToken: tokens.id_token,
		audience: env.GOOGLE_SERVER_CLIENT_ID,
	});
	const payload = ticket.getPayload();

	if (
		!payload?.sub ||
		!payload.email?.endsWith(`@${ALLOWED_DOMAIN}`) ||
		payload.email_verified !== true ||
		payload.hd !== ALLOWED_DOMAIN
	) {
		throw new Error("UNAUTHORIZED_DOMAIN");
	}

	let user = await db.query.users.findFirst({
		where: eq(users.googleId, payload.sub),
	});

	const encryptedRefreshToken = tokens.refresh_token
		? encryptToken(tokens.refresh_token)
		: undefined;

	if (!user) {
		const [newUser] = await db
			.insert(users)
			.values({
				name: payload.name ?? payload.email,
				email: payload.email,
				avatarUrl: payload.picture,
				googleId: payload.sub,
				googleRefreshToken: encryptedRefreshToken,
			})
			.returning();
		if (!newUser) throw new Error("Failed to create user");
		user = newUser;
	} else if (encryptedRefreshToken) {
		await db
			.update(users)
			.set({ googleRefreshToken: encryptedRefreshToken })
			.where(eq(users.id, user.id));
	}

	const sessionId = crypto.randomBytes(32).toString("hex");
	const sessionIdHash = hashSessionId(sessionId);
	const expiresAt = newSessionExpiry();

	await db.insert(sessions).values({
		id: sessionIdHash,
		userId: user.id,
		expiresAt,
	});

	return {
		sessionId,
		user: toSafeUser(user),
		/**
		 * Há um token legível para ler o Classroom? O Google só o envia no primeiro
		 * consentimento; quando é `false`, o app pede o consentimento de novo.
		 */
		classroomLinked:
			encryptedRefreshToken !== undefined || readRefreshToken(user) !== null,
	};
}

/** Revoga o token no Google. Falha de rede não impede o resto (só é registrada). */
export async function revokeGoogleToken(token: string): Promise<void> {
	try {
		await client.revokeToken(token);
	} catch (err) {
		console.warn(
			"[auth] não foi possível revogar o token do Google:",
			err instanceof Error ? err.message : err,
		);
	}
}

const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_DAYS = 30;
/** Renova no máximo uma vez por dia, para não escrever no banco a cada chamada. */
const RENEW_BELOW_DAYS = 29;

function newSessionExpiry(): Date {
	return new Date(Date.now() + SESSION_DAYS * DAY_MS);
}

/** Quem usa o app continua conectado; a sessão só vence depois de 30 dias parada. */
async function renewSession(session: typeof sessions.$inferSelect) {
	if (session.expiresAt.getTime() - Date.now() > RENEW_BELOW_DAYS * DAY_MS) return;
	try {
		await db
			.update(sessions)
			.set({ expiresAt: newSessionExpiry() })
			.where(eq(sessions.id, session.id));
	} catch (err) {
		// A sessão ainda vale: a próxima chamada tenta renovar de novo.
		console.warn("[auth] sessão não renovada:", err instanceof Error ? err.message : err);
	}
}

/** Aceita só o token original: o hash guardado no banco não serve para entrar. */
export async function validateSession(sessionId: string) {
	const result = await db
		.select({
			session: sessions,
			user: users,
		})
		.from(sessions)
		.leftJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, hashSessionId(sessionId)))
		.limit(1);

	const row = result[0];
	if (!row) return null;
	const { session, user } = row;
	if (!session || !user) return null;
	if (session.expiresAt < new Date()) {
		await db.delete(sessions).where(eq(sessions.id, session.id));
		return null;
	}
	await renewSession(session);
	return { ...user, googleRefreshToken: readRefreshToken(user) };
}
