import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { courseMaterials } from "../src/db/schema/index.js";
import {
	type ClassroomCourseSeed,
	type ClassroomMaterialSeed,
	syncClassroomForUser,
} from "../src/services/classroom.service.js";
import {
	callerFor,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const material = (id: string, title: string): ClassroomMaterialSeed => ({
	googleMaterialId: id,
	title,
	fileUrl: `https://exemplo/${id}`,
	materialType: "link",
	summary: null,
});
const course = (materials: ClassroomMaterialSeed[]): ClassroomCourseSeed => ({
	googleCourseId: "turma-1",
	semester: "2026.2",
	startTime: "08:00",
	endTime: "09:30",
	subject: "Big Data",
	professor: "Prof. Teste",
	room: "Sala 1",
	topics: [],
	difficultyLevel: "medio",
	difficultyScore: "3.5",
	difficultyReviewCount: 1,
	materials,
});

describe("materiais da turma na sincronização", () => {
	let database: TestDatabase;
	let user: Awaited<ReturnType<typeof createUser>>;

	beforeAll(async () => {
		database = await createTestDatabase();
	});
	afterAll(() => database.close());
	beforeEach(async () => {
		await database.reset();
		user = await createUser(database.db);
	});

	const sync = (materials: ClassroomMaterialSeed[]) =>
		syncClassroomForUser({
			db: database.db,
			userId: user.id,
			refreshToken: "token",
			fetcher: async () => [course(materials)],
		});
	const rows = async () =>
		(await database.db.select().from(courseMaterials))
			.map((m) => [m.googleMaterialId, m.title])
			.sort();

	it("dois itens com o mesmo título não trocam de lugar, em qualquer ordem", async () => {
		const a = material("yt-a", "YouTube");
		const b = material("yt-b", "YouTube");
		await sync([a, b]);
		await sync([b, a]);
		await sync([{ ...b, fileUrl: "https://novo" }, a]);

		expect(await rows()).toEqual([
			["yt-a", "YouTube"],
			["yt-b", "YouTube"],
		]);
	});

	it("republicar o mesmo arquivo reaproveita a linha antiga", async () => {
		await sync([material("antigo", "Aula 1.pdf")]);
		const [before] = await database.db.select().from(courseMaterials);
		await sync([material("novo", "Aula 1.pdf")]);

		const after = await database.db.select().from(courseMaterials);
		expect(after).toHaveLength(1);
		expect(after[0]).toMatchObject({
			id: before?.id,
			googleMaterialId: "novo",
		});
	});

	it("class.saved devolve as aulas guardadas, sem o erro interno da leitura", async () => {
		await sync([material("a", "Aula 1.pdf")]);
		await database.db
			.update(courseMaterials)
			.set({ ingestionError: "detalhe interno", summary: "texto longo" });

		const saved = await callerFor(database.db, user).class.saved();
		expect(saved).toHaveLength(1);
		expect(saved[0]?.materials[0]?.title).toBe("Aula 1.pdf");
		expect(JSON.stringify(saved)).not.toContain("detalhe interno");
		expect(JSON.stringify(saved)).not.toContain("texto longo");

		// Avisos é a tela que mostra o texto.
		await database.db
			.update(courseMaterials)
			.set({ materialType: "announcement" });
		const [notice] = await callerFor(database.db, user).class.notifications();
		expect(notice?.description).toBe("texto longo");

		const other = await createUser(database.db, "Outra Pessoa");
		expect(await callerFor(database.db, other).class.saved()).toEqual([]);
	});
});
