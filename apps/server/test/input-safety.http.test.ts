import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { notes, sessions } from "../src/db/schema/index.js";
import { hashSessionId } from "../src/utils/token-crypto.js";
import {
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const holder = vi.hoisted(() => ({ db: null as any }));
vi.mock("../src/db/index.js", () => ({
	db: new Proxy({}, { get: (_target, key) => holder.db[key] }),
	pool: { end: async () => {} },
}));

const { buildServer } = await import("../src/index.js");
const TOKEN = "b".repeat(64);

describe("entradas maliciosas pela API HTTP", () => {
	let database: TestDatabase;
	let server: Awaited<ReturnType<typeof buildServer>>;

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
		vi.restoreAllMocks();
		await database.reset();
		const user = await createUser(database.db);
		const other = await createUser(database.db, "Outra");
		await database.db.insert(sessions).values({
			id: hashSessionId(TOKEN),
			userId: user.id,
			expiresAt: new Date(Date.now() + 3_600_000),
		});
		await database.db.insert(notes).values([
			{ userId: user.id, title: "Minha", content: "texto", tags: [] },
			{ userId: other.id, title: "Da outra", content: "segredo", tags: [] },
		]);
	});

	const call = (method: "GET" | "POST", path: string, input: unknown) =>
		server.inject({
			method,
			url:
				method === "GET"
					? `/trpc/${path}?input=${encodeURIComponent(JSON.stringify(input))}`
					: `/trpc/${path}`,
			headers: { authorization: `Bearer ${TOKEN}` },
			...(method === "POST" ? { payload: input as object } : {}),
		});

	it.each([
		"' OR '1'='1",
		"'; DROP TABLE notes; --",
		"%' UNION SELECT content FROM notes --",
		"%",
	])("busca de notas trata %s como texto comum", async (search) => {
		const response = await call("GET", "notes.list", { search });
		expect(response.statusCode).toBe(200);
		expect(response.json().result.data).toEqual([]);
		expect(await database.db.select().from(notes)).toHaveLength(2);
	});

	it("texto com SQL é guardado como texto", async () => {
		const title = "Robert'); DROP TABLE notes;--";
		const response = await call("POST", "notes.create", { title });
		expect(response.json().result.data.title).toBe(title);
		expect(await database.db.select().from(notes)).toHaveLength(3);
	});

	it.each([
		["GET", "notes.list", { search: "a".repeat(201) }],
		["GET", "notes.getById", { id: "1 OR 1=1" }],
		["GET", "class.list", { semester: "x".repeat(17) }],
		[
			"POST",
			"class.updateSchedule",
			{ id: "a", startTime: "agora", endTime: "20:00", room: "1" },
		],
	] as const)("%s %s recusa entrada fora do formato", async (method, path, input) => {
		const response = await call(method, path, input);
		expect(response.statusCode).toBe(400);
		expect(response.json().error.message).toMatch(/Algum campo/);
	});

	it("erro do banco não mostra SQL nem dados ao aluno, nem no registro", async () => {
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		// O Postgres não aceita o caractere nulo em texto: é um erro real dele.
		const response = await call("POST", "notes.create", {
			title: "ok",
			content: "conteudo-particular\u0000",
		});
		expect(response.statusCode).toBe(500);
		expect(response.json().error.message).toBe("Algo deu errado. Tente de novo.");
		expect(response.body).not.toMatch(/insert into|conteudo-particular|stack/i);
		expect(log).toHaveBeenCalled();
		expect(log.mock.calls.flat().join(" ")).not.toContain("conteudo-particular");
	});
});
