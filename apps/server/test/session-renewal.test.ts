import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sessions } from "../src/db/schema/sessions.js";
import { hashSessionId } from "../src/utils/token-crypto.js";
import { createTestDatabase, createUser, type TestDatabase } from "./helpers/pglite-db.js";

const holder = vi.hoisted(() => ({ db: null as any }));
vi.mock("../src/db/index.js", () => ({
	get db() {
		return holder.db;
	},
}));

const { validateSession } = await import("../src/services/auth.service.js");

const TOKEN = "token-do-aparelho";
const DAY_MS = 24 * 60 * 60 * 1000;

describe("validade da sessão", () => {
	let database: TestDatabase;
	let userId: string;

	beforeAll(async () => {
		database = await createTestDatabase();
		holder.db = database.db;
	});
	afterAll(() => database.close());
	beforeEach(async () => {
		holder.db = database.db;
		await database.reset();
		userId = (await createUser(database.db)).id;
	});

	const open = (days: number) =>
		database.db.insert(sessions).values({
			id: hashSessionId(TOKEN),
			userId,
			expiresAt: new Date(Date.now() + days * DAY_MS),
		});
	const daysLeft = async () => {
		const [row] = await database.db
			.select()
			.from(sessions)
			.where(eq(sessions.id, hashSessionId(TOKEN)));
		return row ? (row.expiresAt.getTime() - Date.now()) / DAY_MS : null;
	};

	it("usar o app renova a sessão por mais 30 dias", async () => {
		await open(2);
		expect((await validateSession(TOKEN))?.id).toBe(userId);
		expect(await daysLeft()).toBeGreaterThan(29.9);
	});

	it("não escreve de novo no mesmo dia", async () => {
		await open(29.5);
		expect((await validateSession(TOKEN))?.id).toBe(userId);
		expect(await daysLeft()).toBeLessThan(29.6);
	});

	it("a sessão vencida não volta a valer", async () => {
		await open(-1);
		expect(await validateSession(TOKEN)).toBeNull();
		expect(await daysLeft()).toBeNull();
	});

	it("se a renovação falhar, o aluno continua conectado", async () => {
		await open(2);
		vi.spyOn(console, "warn").mockImplementation(() => {});
		holder.db = {
			select: database.db.select.bind(database.db),
			update: () => {
				throw new Error("banco fora do ar");
			},
		};
		expect((await validateSession(TOKEN))?.id).toBe(userId);
	});
});
