import { beforeEach, describe, expect, it } from "vitest";
import { appRouter } from "../src/trpc/router.js";
import { createClassroomMockDatabase } from "./helpers/classroom-mock-db.js";

describe("Materials and Quiz tRPC Routers", () => {
	const mockUser = {
		id: crypto.randomUUID(),
		name: "Aluno de Engenharia",
		email: "aluno@ucsal.edu.br",
		avatarUrl: null,
		googleId: "google-uid-123",
		googleRefreshToken: null,
		createdAt: new Date(),
		updatedAt: new Date(),
	};

	let mockDb: ReturnType<typeof createClassroomMockDatabase>;
	let caller: ReturnType<typeof appRouter.createCaller>;

	beforeEach(() => {
		mockDb = createClassroomMockDatabase();
		caller = appRouter.createCaller({
			db: mockDb as any,
			user: mockUser,
			req: {} as any,
			res: {} as any,
		});
	});

	it("should list materials and submit quiz attempts", async () => {
		const classSessionId = crypto.randomUUID();
		mockDb.enrollmentsStore.push({ userId: mockUser.id, classSessionId });

		mockDb.materialsStore.push({
			id: crypto.randomUUID(),
			classSessionId,
			title: "Apostila de Engenharia de Software.pdf",
			fileUrl: "https://storage.ucsal.br/apostila.pdf",
			materialType: "pdf",
			summary: "Resumo sobre processos ágeis",
			createdAt: new Date(),
		});

		const materials = await caller.materials.listByClass({ classSessionId });
		expect(materials.length).toBe(1);
		expect(materials[0].title).toBe("Apostila de Engenharia de Software.pdf");

		const quizId = crypto.randomUUID();
		const correctOptionId = crypto.randomUUID();
		mockDb.quizzesStore.push({
			id: quizId,
			classSessionId,
			title: "Quiz 1 - Arquitetura de Software",
			difficulty: "medio",
			questionsJson: [
				{
					id: "q1",
					topic: "SOLID",
					text: "O que é OCP?",
					explanation: "OCP é o Princípio Aberto-Fechado.",
					sourceExcerpt: "Resumo sobre processos ágeis",
					options: [
						{
							id: correctOptionId,
							text: "Aberto para extensão, fechado para modificação",
							correct: true,
						},
						{
							id: crypto.randomUUID(),
							text: "Outra alternativa",
							correct: false,
						},
					],
				},
			],
			createdAt: new Date(),
		});

		const quiz = await caller.quiz.getByClass({ classSessionId });
		expect(quiz?.id).toBe(quizId);
		// O gabarito vai junto: o app decide quando mostrá-lo
		const publicQuestion = quiz?.questionsJson?.[0] as {
			options: Array<{ correct?: boolean }>;
		};
		expect(publicQuestion.options[0]).toHaveProperty("correct");

		const attempt = await caller.quiz.submitAttempt({
			quizId,
			answers: [{ questionId: "q1", optionId: correctOptionId }],
			timeSpentSeconds: 120,
		});

		expect(attempt.correct).toBe(1);
		expect(attempt.total).toBe(1);
		expect(attempt.score).toBe(100);
		expect(mockDb.attemptsStore[0].userId).toBe(mockUser.id);
		expect(mockDb.attemptsStore[0].timeSpentSeconds).toBe(120);
	});
});
