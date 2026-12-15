import { beforeEach, describe, expect, it } from "vitest";
import { appRouter } from "../src/trpc/router.js";
import { formatTimeAgo } from "../src/utils/time-ago.js";
import { createClassroomMockDatabase } from "./helpers/classroom-mock-db.js";

// Só estas rotas podem responder sem login. Uma rota nova fora da lista precisa exigir login.
// `auth.logout` é pública para encerrar também uma sessão já expirada.
const PUBLIC_ROUTES = [
	"auth.me",
	"auth.loginWithGoogle",
	"auth.logout",
	"health.check",
];
const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const QUIZ_ID = "22222222-2222-4222-8222-222222222222";

function callerFor(db: any, userId: string | null) {
	return appRouter.createCaller({
		db,
		user: userId ? ({ id: userId } as any) : null,
		req: {} as any,
		res: {} as any,
	});
}

describe("rotas protegidas", () => {
	let db: ReturnType<typeof createClassroomMockDatabase>;

	beforeEach(() => {
		db = createClassroomMockDatabase();
		db.classSessionsStore.push({ id: CLASS_ID, subject: "BD", room: "Sala 1" });
		db.enrollmentsStore.push({ userId: "ana", classSessionId: CLASS_ID });
		db.quizzesStore.push({
			id: QUIZ_ID,
			classSessionId: CLASS_ID,
			questionsJson: [],
		});
	});

	const paths = Object.keys((appRouter as any)._def.procedures);

	it.each(paths.filter((path) => !PUBLIC_ROUTES.includes(path)))(
		"%s exige login",
		async (path) => {
			const call = path
				.split(".")
				.reduce((node: any, key) => node[key], callerFor(db, null));
			await expect(call()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
		},
	);

	it("quem não é da turma não vê material, quiz nem muda o horário", async () => {
		const intruder = callerFor(db, "intruso");
		const schedule = {
			id: CLASS_ID,
			startTime: "10:00",
			endTime: "11:00",
			room: "X",
		};
		for (const attempt of [
			intruder.materials.listByClass({ classSessionId: CLASS_ID }),
			intruder.quiz.getByClass({ classSessionId: CLASS_ID }),
			intruder.quiz.getById({ quizId: QUIZ_ID }),
			intruder.quiz.submitAttempt({
				quizId: QUIZ_ID,
				answers: [],
				timeSpentSeconds: 1,
			}),
			intruder.class.updateSchedule(schedule),
		]) {
			await expect(attempt).rejects.toMatchObject({ code: "NOT_FOUND" });
		}
		expect(db.classSessionsStore[0].room).toBe("Sala 1");
		expect(db.attemptsStore).toHaveLength(0);

		await callerFor(db, "ana").class.updateSchedule(schedule);
		expect(db.classSessionsStore[0].room).toBe("X");
	});

	it("notificações mostram o tempo real, da mais nova para a mais antiga", async () => {
		const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000 - 1000);
		db.materialsStore.push(
			{
				id: "m1",
				classSessionId: CLASS_ID,
				title: "Antigo",
				materialType: "pdf",
				createdAt: hoursAgo(50),
			},
			{
				id: "m2",
				classSessionId: CLASS_ID,
				title: "Novo",
				materialType: "assignment",
				createdAt: hoursAgo(3),
			},
		);
		const result = await callerFor(db, "ana").class.notifications();
		expect(result.map((n) => [n.id, n.timeAgo])).toEqual([
			["m2", "3h"],
			["m1", "2d"],
		]);
	});
});

describe("formatTimeAgo", () => {
	const now = new Date("2026-12-15T12:00:00Z");
	it.each([
		["2026-12-15T12:00:30Z", "agora"],
		["2026-12-15T11:59:30Z", "agora"],
		["2026-12-15T11:48:00Z", "12 min"],
		["2026-12-15T09:00:00Z", "3h"],
		["2026-12-13T11:00:00Z", "2d"],
	])("%s vira %s", (date, expected) => {
		expect(formatTimeAgo(new Date(date), now)).toBe(expected);
	});
});
