import { eq } from "drizzle-orm";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { sessions, users } from "../src/db/schema/index.js";
import { encryptToken, hashSessionId } from "../src/utils/token-crypto.js";
import {
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

// O servidor usa o `db` do módulo; aqui ele aponta para um Postgres em memória.
const holder = vi.hoisted(() => ({ db: null as any }));
vi.mock("../src/db/index.js", () => ({
	db: new Proxy({}, { get: (_target, key) => holder.db[key] }),
	pool: { end: async () => {} },
}));

const { buildServer } = await import("../src/index.js");
const { validateSession } = await import("../src/services/auth.service.js");

const TOKEN = "a".repeat(64);
const inOneHour = () => new Date(Date.now() + 3_600_000);

describe("sessão pela API HTTP", () => {
	let database: TestDatabase;
	let server: Awaited<ReturnType<typeof buildServer>>;
	let userId: string;

	beforeAll(async () => {
		database = await createTestDatabase();
		holder.db = database.db;
		server = await buildServer();
	});

	afterAll(async () => {
		await server.close();
		await database.close();
	});

	beforeEach(async () => {
		await database.reset();
		userId = (await createUser(database.db)).id;
	});

	const saveSession = (id: string, expiresAt = inOneHour()) =>
		database.db.insert(sessions).values({ id, userId, expiresAt });

	const request = (token: string, path = "class.list", method = "GET") =>
		server.inject({
			method: method as "GET" | "POST",
			url: `/trpc/${path}`,
			headers: {
				authorization: `Bearer ${token}`,
				"content-type": "application/json",
			},
		});

	it("aceita o token original", async () => {
		await saveSession(hashSessionId(TOKEN));
		expect((await request(TOKEN)).statusCode).toBe(200);
	});

	it("recusa o hash que está no banco", async () => {
		await saveSession(hashSessionId(TOKEN));
		expect((await request(hashSessionId(TOKEN))).statusCode).toBe(401);
	});

	it("recusa sessão antiga, gravada com o token puro", async () => {
		await saveSession(TOKEN);
		expect((await request(TOKEN)).statusCode).toBe(401);
	});

	it("recusa e apaga sessão vencida", async () => {
		await saveSession(hashSessionId(TOKEN), new Date(Date.now() - 1000));
		expect((await request(TOKEN)).statusCode).toBe(401);
		expect(await database.db.select().from(sessions)).toHaveLength(0);
	});

	it("sair encerra a sessão no servidor", async () => {
		await saveSession(hashSessionId(TOKEN));
		expect((await request(TOKEN, "auth.logout", "POST")).statusCode).toBe(200);
		const left = await database.db
			.select()
			.from(sessions)
			.where(eq(sessions.userId, userId));
		expect(left).toHaveLength(0);
		expect((await request(TOKEN)).statusCode).toBe(401);
	});

	it("chave de criptografia trocada não derruba o aluno nem apaga o token", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const stored = encryptToken("token-do-google", "chave-antiga");
		await database.db
			.update(users)
			.set({ googleRefreshToken: stored })
			.where(eq(users.id, userId));
		await saveSession(hashSessionId(TOKEN));

		expect((await request(TOKEN)).statusCode).toBe(200);
		expect((await request(TOKEN)).statusCode).toBe(200);
		expect((await validateSession(TOKEN))?.googleRefreshToken).toBeNull();

		const [user] = await database.db
			.select()
			.from(users)
			.where(eq(users.id, userId));
		expect(user?.googleRefreshToken).toBe(stored);

		// Um aviso só, e sem o token dentro dele.
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0])).not.toContain(stored);
		warn.mockRestore();
	});

	it("com a chave certa, o token do Google é lido", async () => {
		await database.db
			.update(users)
			.set({ googleRefreshToken: encryptToken("token-do-google") })
			.where(eq(users.id, userId));
		await saveSession(hashSessionId(TOKEN));
		expect((await validateSession(TOKEN))?.googleRefreshToken).toBe(
			"token-do-google",
		);
	});
});
