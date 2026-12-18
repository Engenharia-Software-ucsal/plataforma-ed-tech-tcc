import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import type { StoredQuizQuestion } from "../src/services/quiz/ports.js";
import {
	type ClassroomCourseSeed,
	syncClassroomForUser,
} from "../src/services/classroom.service.js";
import {
	callerFor,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const bigData: ClassroomCourseSeed = {
	googleCourseId: "turma-1",
	semester: "2026.2",
	startTime: "19:00",
	endTime: "20:40",
	subject: "Big Data",
	professor: "Docente",
	room: "Lab 305",
	topics: [],
	difficultyLevel: "medio",
	difficultyScore: "3.5",
	difficultyReviewCount: 1,
	materials: [
		{
			googleMaterialId: "pdf",
			title: "Hadoop.pdf",
			fileUrl: "https://exemplo/pdf",
			materialType: "pdf",
			summary: "O HDFS guarda arquivos em blocos replicados.",
		},
		{
			googleMaterialId: "aviso",
			title: "Aviso: Boa tarde, pessoal!",
			fileUrl: "https://exemplo/aviso",
			materialType: "announcement",
			summary: "A prova será na sala 202, às dezenove horas.",
		},
	],
};

/** O caminho do aluno de ponta a ponta, num Postgres de teste, sem Google nem IA de verdade. */
describe("fluxo do aluno", () => {
	let database: TestDatabase;
	let ana: Awaited<ReturnType<typeof createUser>>;

	beforeAll(async () => {
		database = await createTestDatabase();
	});
	afterAll(() => database.close());
	beforeEach(async () => {
		vi.stubEnv("QUIZ_AI_PROVIDER", "");
		vi.stubEnv("EMBEDDING_PROVIDER", "");
		await database.reset();
		ana = await createUser(database.db);
		await syncClassroomForUser({
			db: database.db,
			userId: ana.id,
			refreshToken: "token",
			fetcher: async () => [bigData],
		});
	});
	afterEach(() => vi.unstubAllEnvs());

	const api = (user = ana) => callerFor(database.db, user);
	async function classId() {
		const [saved] = await api().class.saved();
		return saved?.id as string;
	}
	async function quizOf(questionCount?: 3 | 5 | 10) {
		const { quizId } = await api().quiz.requestGeneration({
			classSessionId: await classId(),
			questionCount,
		});
		return api().quiz.getById({ quizId });
	}
	type Quiz = Awaited<ReturnType<typeof quizOf>>;
	const answer = (quiz: Quiz, correct: boolean) =>
		api().quiz.submitAttempt({
			quizId: quiz.id,
			timeSpentSeconds: 60,
			answers: (quiz.questionsJson as StoredQuizQuestion[]).map((q) => ({
				questionId: q.id,
				optionId: q.options.find((o) => o.correct === correct)?.id as string,
				certainty: "certeza" as const,
			})),
		});

	it("vê as aulas salvas, faz o quiz e a revisão é marcada", async () => {
		expect((await api().class.saved()).map((c) => c.subject)).toEqual([
			"Big Data",
		]);
		expect((await api().review.overview()).items[0]?.status).toBe("new");

		const quiz = await quizOf();
		expect(quiz.questionsJson).toHaveLength(5);
		expect(await answer(quiz, true)).toMatchObject({ correct: 5, score: 100 });

		const review = await api().review.overview();
		expect(review.doneToday).toBe(1);
		expect(review.items[0]).toMatchObject({ status: "scheduled", dueInDays: 1 });
	});

	it("recebe a quantidade de perguntas que escolheu", async () => {
		for (const count of [3, 5, 10] as const) {
			expect((await quizOf(count)).questionsJson).toHaveLength(count);
		}
	});

	it("o nível sobe com os acertos e desce com os erros", async () => {
		const first = await quizOf();
		expect(first.difficulty).toBe("medio");
		await answer(first, true);
		const second = await quizOf();
		expect(second.difficulty).toBe("dificil");

		await answer(second, false);
		await answer(await quizOf(), false);
		expect((await quizOf()).difficulty).toBe("facil");
	});

	it("nenhuma pergunta sai de aviso", async () => {
		const quiz = await quizOf(10);
		expect(JSON.stringify(quiz.questionsJson)).not.toContain("sala 202");
		expect(JSON.stringify(quiz.questionsJson)).toContain("HDFS");
	});

	it("quem não é da turma não vê a aula nem o quiz", async () => {
		const quiz = await quizOf();
		const bia = await createUser(database.db, "Bia");
		expect(await api(bia).class.saved()).toEqual([]);
		await expect(
			api(bia).quiz.getById({ quizId: quiz.id }),
		).rejects.toMatchObject({ code: "NOT_FOUND" });
	});
});
