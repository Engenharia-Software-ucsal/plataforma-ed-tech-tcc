import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
	courseMaterials,
	notes,
	quizAttempts,
	quizzes,
	rankingPreferences,
	users,
} from "../src/db/schema/index.js";
import { deleteAccount } from "../src/services/account.service.js";
import { enrollUserInClasses } from "../src/services/class-enrollment.service.js";
import {
	drawNickname,
	getClassRanking,
} from "../src/services/ranking.service.js";
import {
	callerFor,
	createClassSession,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

// Quarta-feira, meio-dia em Salvador. A semana começou na segunda, 14/12.
const NOW = new Date("2026-12-16T15:00:00Z");

describe("dados pessoais e ranking", () => {
	let database: TestDatabase;
	let ana: Awaited<ReturnType<typeof createUser>>;
	let bia: Awaited<ReturnType<typeof createUser>>;
	let bd: Awaited<ReturnType<typeof createClassSession>>;
	let redes: Awaited<ReturnType<typeof createClassSession>>;

	beforeAll(async () => {
		database = await createTestDatabase();
	});
	afterAll(() => database.close());
	beforeEach(async () => {
		await database.reset();
		ana = await createUser(database.db, "Ana");
		bia = await createUser(database.db, "Bia");
		bd = await createClassSession(database.db, "Banco de Dados");
		redes = await createClassSession(database.db, "Redes");
		for (const user of [ana, bia]) {
			await enrollUserInClasses(database.db, user.id, [bd.id, redes.id]);
		}
	});

	const as = (user: typeof ana) => callerFor(database.db, user);

	async function answer(
		user: typeof ana,
		classSessionId: string,
		createdAt = new Date(),
	) {
		const [quiz] = await database.db
			.insert(quizzes)
			.values({
				classSessionId,
				title: "Quiz",
				questionsJson: [
					{
						id: "q1",
						topic: "Normalização",
						text: "O que é 2FN?",
						explanation: "",
						sourceExcerpt: "",
						options: [
							{ id: "a", text: "Certa", correct: true },
							{ id: "b", text: "Errada", correct: false },
						],
					},
				],
			})
			.returning();
		const row = {
			quizId: quiz?.id as string,
			userId: user.id,
			score: "0",
			answersJson: [{ questionId: "q1", optionId: "b", certainty: "certeza" }],
			timeSpentSeconds: 20,
			createdAt,
		};
		await database.db.insert(quizAttempts).values(row);
		return row;
	}

	it("todas as rotas exigem login", async () => {
		const anonymous = callerFor(database.db, null);
		for (const attempt of [
			anonymous.account.exportData(),
			anonymous.account.deleteQuizAnswers({ confirm: true }),
			anonymous.ranking.preference(),
			anonymous.ranking.setPreference({ visibility: "name" }),
			anonymous.ranking.byClass({ classSessionId: bd.id }),
		]) {
			await expect(attempt).rejects.toMatchObject({ code: "UNAUTHORIZED" });
		}
	});

	describe("baixar meus dados", () => {
		it("traz notas e respostas do aluno, em texto, sem segredos nem dados de outros", async () => {
			await database.db
				.update(users)
				.set({ googleRefreshToken: "segredo-do-google" })
				.where(eq(users.id, ana.id));
			await database.db.insert(notes).values([
				{
					userId: ana.id,
					title: "Da Ana",
					content: "2FN",
					classSessionId: bd.id,
				},
				{ userId: bia.id, title: "Da Bia", content: "privado" },
			]);
			await answer(ana, bd.id);
			await answer(bia, redes.id);

			const data = await as(ana).account.exportData();
			expect(data.conta).toMatchObject({
				nome: "Ana",
				classroomConectado: true,
			});
			expect(data.notas).toHaveLength(1);
			expect(data.notas[0]).toMatchObject({
				titulo: "Da Ana",
				texto: "2FN",
				materia: "Banco de Dados",
			});
			expect(data.quizzes).toHaveLength(1);
			expect(data.quizzes[0]?.respostas).toEqual([
				{
					assunto: "Normalização",
					pergunta: "O que é 2FN?",
					suaResposta: "Errada",
					acertou: false,
					certeza: "certeza",
				},
			]);
			const text = JSON.stringify(data);
			expect(text).not.toContain("segredo-do-google");
			expect(text).not.toContain("privado");
			expect(text).not.toContain(bia.email);
		});
	});

	describe("apagar respostas", () => {
		it("apaga só as do aluno, de uma matéria ou de todas, e mantém os quizzes", async () => {
			await answer(ana, bd.id);
			await answer(ana, redes.id);
			await answer(bia, bd.id);
			// Só aula com documento lido entra na revisão.
			await database.db.insert(courseMaterials).values({
				classSessionId: redes.id,
				title: "Redes.pdf",
				fileUrl: "https://drive.google.com/file/d/redes",
				materialType: "pdf",
				ingestionStatus: "ready",
			});

			expect(
				await as(ana).account.deleteQuizAnswers({
					classSessionId: bd.id,
					confirm: true,
				}),
			).toEqual({ deleted: 1 });
			const { items } = await as(ana).review.overview();
			expect(items.map((i) => i.subject)).toEqual(["Redes"]);

			expect(
				await as(ana).account.deleteQuizAnswers({ confirm: true }),
			).toEqual({ deleted: 1 });
			const left = await database.db.select().from(quizAttempts);
			expect(left.map((a) => a.userId)).toEqual([bia.id]);
			expect(await database.db.select().from(quizzes)).toHaveLength(3);
		});
	});

	describe("ranking", () => {
		const ranking = (user: typeof ana) =>
			getClassRanking(database.db, bd.id, user.id, NOW);

		it("ninguém aparece sem escolher, e quem sai some na hora", async () => {
			await answer(ana, bd.id, NOW);
			expect(await as(ana).ranking.preference()).toEqual({
				visibility: "hidden",
				nickname: null,
			});
			expect(await ranking(bia)).toEqual([]);

			await as(ana).ranking.setPreference({ visibility: "name" });
			expect(await ranking(bia)).toEqual([
				{ label: "Ana", quizzes: 1, isMe: false },
			]);

			await as(ana).ranking.setPreference({ visibility: "hidden" });
			expect(await ranking(bia)).toEqual([]);
		});

		it("com apelido, o nome não sai do servidor e o apelido só muda a pedido", async () => {
			await answer(ana, bd.id, NOW);
			const { nickname } = await as(ana).ranking.setPreference({
				visibility: "nickname",
			});
			expect(nickname).toMatch(/^\S+ \d{1,2}$/);
			expect(
				(await as(ana).ranking.setPreference({ visibility: "nickname" }))
					.nickname,
			).toBe(nickname);

			const rows = await ranking(bia);
			expect(rows).toEqual([{ label: nickname, quizzes: 1, isMe: false }]);
			expect(JSON.stringify(rows)).not.toContain("Ana");
		});

		it("conta quizzes diferentes da semana, até três por dia, só daquela aula", async () => {
			await as(ana).ranking.setPreference({ visibility: "name" });
			const monday = new Date("2026-12-14T12:00:00Z");
			for (let i = 0; i < 5; i++) await answer(ana, bd.id, monday);
			const repeated = await answer(ana, bd.id, NOW);
			await database.db.insert(quizAttempts).values(repeated);
			// Domingo à noite em Salvador já é segunda em UTC: não conta nesta semana.
			await answer(ana, bd.id, new Date("2026-12-14T02:00:00Z"));
			await answer(ana, redes.id, NOW);

			expect(await ranking(ana)).toEqual([
				{ label: "Ana", quizzes: 4, isMe: true },
			]);
		});

		it("só quem é da turma vê, e excluir a conta apaga a escolha", async () => {
			const intruder = await createUser(database.db, "Fora");
			await expect(
				as(intruder).ranking.byClass({ classSessionId: bd.id }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });

			await as(ana).ranking.setPreference({ visibility: "name" });
			await deleteAccount(database.db, ana, async () => {});
			expect(await database.db.select().from(rankingPreferences)).toEqual([]);
		});

		it("sorteia apelidos válidos nos extremos", () => {
			expect(drawNickname(() => 0)).toBe("Arara 1");
			expect(drawNickname(() => 0.9999)).toBe("Tucano 99");
		});
	});
});
