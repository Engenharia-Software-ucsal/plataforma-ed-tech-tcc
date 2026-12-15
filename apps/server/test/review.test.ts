import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
	classEnrollments,
	classSessions,
	courseMaterials,
	quizAttempts,
	quizzes,
} from "../src/db/schema/index.js";
import {
	getReviewOverview,
	nextReviewDay,
	topicsToReview,
} from "../src/services/review.service.js";
import { dayNumber } from "../src/utils/school-day.js";
import {
	callerFor,
	createClassSession,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const NOW = new Date("2026-12-15T15:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000);
const today = dayNumber(NOW);

describe("nextReviewDay", () => {
	const due = (...attempts: Array<[score: number, daysAgo: number]>) => {
		const day = nextReviewDay(
			attempts.map(([score, ago]) => ({ score, createdAt: daysAgo(ago) })),
		);
		return day === null ? null : day - today;
	};

	it("sem tentativas não há data", () => {
		expect(due()).toBeNull();
	});

	it("a primeira vez volta no dia seguinte, com qualquer nota", () => {
		expect(due([100, 0])).toBe(1);
		expect(due([20, 0])).toBe(1);
	});

	it("acertar na data certa aumenta o intervalo: 1, 3, 7, 14, 30 e para em 30", () => {
		expect(due([100, 1], [100, 0])).toBe(3);
		expect(due([100, 4], [100, 3], [80, 0])).toBe(7);
		expect(
			due([100, 55], [100, 54], [100, 51], [100, 44], [100, 30], [100, 0]),
		).toBe(30);
	});

	it("nota média repete o intervalo e nota baixa recomeça", () => {
		expect(due([100, 4], [100, 3], [60, 0])).toBe(3);
		expect(due([100, 4], [100, 3], [20, 0])).toBe(1);
	});

	it("acerto no chute não aumenta o intervalo, mas também não recomeça", () => {
		const day = nextReviewDay([
			{ score: 100, createdAt: daysAgo(4) },
			{ score: 100, createdAt: daysAgo(3) },
			{ score: 100, solidScore: 0, createdAt: NOW },
		]);
		expect(day).toBe(today + 3);
	});

	it("repetir no mesmo dia não empurra a data; errar antes da hora recomeça", () => {
		expect(due([100, 0], [100, 0], [100, 0])).toBe(1);
		expect(due([100, 4], [100, 3], [100, 2])).toBe(0);
		expect(due([100, 4], [100, 3], [20, 1])).toBe(0);
	});

	it("o dia vira à meia-noite de Salvador, não à de Londres", () => {
		expect(dayNumber(new Date("2026-12-16T02:59:00Z"))).toBe(today);
		expect(dayNumber(new Date("2026-12-16T03:00:00Z"))).toBe(today + 1);
	});
});

describe("topicsToReview", () => {
	const question = (id: string) => ({
		id,
		topic: id,
		text: "?",
		explanation: "",
		sourceExcerpt: "",
		options: [
			{ id: "certa", text: "a", correct: true },
			{ id: "errada", text: "b", correct: false },
		],
	});

	it("põe primeiro o erro com certeza, depois os outros erros, depois o acerto no chute", () => {
		const questions = ["chutou", "travou", "convicto", "sabia"].map(question);
		const answers = [
			{ questionId: "chutou", optionId: "certa", certainty: "chute" },
			{ questionId: "convicto", optionId: "errada", certainty: "certeza" },
			{ questionId: "sabia", optionId: "certa", certainty: "acho" },
		] as const;
		expect(topicsToReview(questions, [...answers])).toEqual([
			"convicto",
			"travou",
		]);
		expect(topicsToReview([question("chutou")], [answers[0]])).toEqual([
			"chutou",
		]);
	});
});

describe("review.overview", () => {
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

	async function enroll(
		subject: string,
		options: { material?: "ready" | "pending"; semester?: string } = {},
	) {
		const [session] = await database.db
			.insert(classSessions)
			.values({
				subject,
				professor: "Prof. Teste",
				room: "Sala 1",
				startTime: "08:00",
				endTime: "09:40",
				semester: options.semester ?? "2026.2",
			})
			.returning();
		if (!session) throw new Error("aula não criada");
		await database.db
			.insert(classEnrollments)
			.values({ userId: user.id, classSessionId: session.id });
		if (options.material) {
			await database.db.insert(courseMaterials).values({
				classSessionId: session.id,
				title: "Slides.pdf",
				fileUrl: "https://exemplo/slides.pdf",
				materialType: "pdf",
				ingestionStatus: options.material,
			});
		}
		return session;
	}

	/** Quiz de duas perguntas; `right` diz quantas o aluno acertou. */
	async function attempt(
		classSessionId: string,
		right: 0 | 1 | 2,
		ago: number,
		userId = user.id,
	) {
		const questions = ["Normalização", "Transações"].map((topic, i) => ({
			id: `q${i}`,
			topic,
			text: "?",
			explanation: "",
			sourceExcerpt: "",
			options: [
				{ id: "certa", text: "a", correct: true },
				{ id: "errada", text: "b", correct: false },
			],
		}));
		const [quiz] = await database.db
			.insert(quizzes)
			.values({ classSessionId, title: "Quiz", questionsJson: questions })
			.returning();
		await database.db.insert(quizAttempts).values({
			quizId: quiz?.id as string,
			userId,
			score: String((right / 2) * 100),
			answersJson: questions.map((q, i) => ({
				questionId: q.id,
				optionId: i < right ? "certa" : "errada",
			})),
			timeSpentSeconds: 30,
			createdAt: daysAgo(ago),
		});
	}

	const overview = (requireReadPdf = false) =>
		getReviewOverview(database.db, user.id, { requireReadPdf, now: NOW });

	it("exige login", async () => {
		await expect(
			callerFor(database.db, null).review.overview(),
		).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	});

	it("sem aulas devolve lista vazia", async () => {
		expect(await overview()).toEqual({
			items: [],
			doneToday: 0,
		});
	});

	it("ordena: o que está na hora, depois as aulas sem quiz, depois as em dia", async () => {
		const ok = await enroll("Cálculo", { material: "ready" });
		const fresh = await enroll("Redes", { material: "ready" });
		const due = await enroll("Banco de Dados", { material: "ready" });
		await attempt(ok.id, 2, 0);
		await attempt(due.id, 1, 5);

		const { items, doneToday } = await overview();
		expect(items.map((i) => [i.classSessionId, i.status, i.dueInDays])).toEqual(
			[
				[due.id, "due", -4],
				[fresh.id, "new", null],
				[ok.id, "scheduled", 1],
			],
		);
		expect(items[0]?.last).toEqual({
			correct: 1,
			total: 2,
			daysAgo: 5,
			topicsToReview: ["Transações"],
		});
		expect(doneToday).toBe(1);
	});

	it("não sugere aula sem material, de semestre passado ou com PDF ainda não lido", async () => {
		await enroll("Sem material");
		await enroll("Antiga", { material: "ready", semester: "2025.1" });
		await enroll("Lendo o PDF", { material: "pending" });

		expect((await overview(true)).items).toEqual([]);
		expect((await overview(false)).items.map((i) => i.subject)).toEqual([
			"Lendo o PDF",
		]);
	});

	it("não sugere aula que só tem avisos e atividades, nem se já teve quiz", async () => {
		const session = await enroll("Só avisos");
		await database.db.insert(courseMaterials).values(
			["announcement", "assignment"].map((materialType) => ({
				classSessionId: session.id,
				title: "Boa tarde, pessoal!",
				fileUrl: "https://exemplo",
				materialType,
				summary: "Prova na sala 202.",
			})),
		);
		expect((await overview()).items).toEqual([]);

		await attempt(session.id, 1, 5);
		expect((await overview()).items).toEqual([]);
	});

	it("não mistura tentativas de outro aluno nem aulas em que não está", async () => {
		const mine = await enroll("Redes", { material: "ready" });
		const other = await createUser(database.db, "Outra Pessoa");
		await attempt(mine.id, 0, 3, other.id);
		const notMine = await createClassSession(database.db, "Física");
		await attempt(notMine.id, 0, 3);

		const { items, doneToday } = await overview();
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ subject: "Redes", status: "new" });
		expect(doneToday).toBe(0);
	});
});
