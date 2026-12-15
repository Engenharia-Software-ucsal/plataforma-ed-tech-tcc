import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
	classSessions,
	quizAttempts,
	quizzes,
} from "../src/db/schema/index.js";
import { enrollUserInClasses } from "../src/services/class-enrollment.service.js";
import { syncClassroomForUser } from "../src/services/classroom.service.js";
import {
	callerFor,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const course = (weekdays?: number[]) => ({
	googleCourseId: "g1",
	semester: "2026.2",
	startTime: "19:00",
	endTime: "20:40",
	weekdays,
	subject: "Banco de Dados",
	professor: "Prof. Teste",
	room: "Sala 1",
	topics: [],
	difficultyLevel: "medio" as const,
	difficultyScore: "0.0",
	difficultyReviewCount: 0,
	materials: [],
});

describe("dias da semana e certeza, no Postgres", () => {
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

	const sync = (weekdays?: number[]) =>
		syncClassroomForUser({
			db: database.db,
			userId: user.id,
			refreshToken: "token",
			fetcher: async () => [course(weekdays)],
		});
	const only = async () =>
		(await database.db.select().from(classSessions))[0] as NonNullable<
			typeof classSessions.$inferSelect
		>;

	it("guarda os dias vindos do Classroom e não apaga os informados no app", async () => {
		await sync();
		expect((await only()).weekdays).toEqual([]);

		await sync([1, 3]);
		expect((await only()).weekdays).toEqual([1, 3]);

		const { id } = await only();
		const caller = callerFor(database.db, user);
		const schedule = {
			id,
			startTime: "18:30",
			endTime: "20:10",
			room: "Lab 2",
		};
		await caller.class.updateSchedule({ ...schedule, weekdays: [5, 2, 5] });
		expect((await only()).weekdays).toEqual([2, 5]);

		await sync([1, 3]);
		await caller.class.updateSchedule(schedule);
		expect((await only()).weekdays).toEqual([2, 5]);
		await expect(
			caller.class.updateSchedule({ ...schedule, weekdays: [7] }),
		).rejects.toThrow();
	});

	it("guarda a certeza de cada resposta e recusa valor desconhecido", async () => {
		await sync();
		const { id } = await only();
		await enrollUserInClasses(database.db, user.id, [id]);
		const [quiz] = await database.db
			.insert(quizzes)
			.values({
				classSessionId: id,
				title: "Quiz",
				questionsJson: [
					{
						id: "q1",
						topic: "t",
						text: "?",
						explanation: "",
						sourceExcerpt: "trecho",
						options: [{ id: "a", text: "a", correct: true }],
					},
				],
			})
			.returning();
		const quizId = quiz?.id as string;
		const caller = callerFor(database.db, user);
		const answer = { questionId: "q1", optionId: "a" };

		await caller.quiz.submitAttempt({
			quizId,
			answers: [{ ...answer, certainty: "chute" }],
			timeSpentSeconds: 3,
		});
		const [attempt] = await database.db.select().from(quizAttempts);
		expect(attempt?.answersJson).toEqual([{ ...answer, certainty: "chute" }]);

		await expect(
			caller.quiz.submitAttempt({
				quizId,
				answers: [{ ...answer, certainty: "talvez" as never }],
				timeSpentSeconds: 3,
			}),
		).rejects.toThrow();
		expect(
			(await caller.quiz.getById({ quizId })).questionsJson[0],
		).toMatchObject({ sourceExcerpt: "trecho" });
	});
});
