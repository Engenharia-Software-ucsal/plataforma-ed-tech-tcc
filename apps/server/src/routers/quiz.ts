import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { courseMaterials, quizAttempts, quizzes } from "../db/schema/index.js";
import { assertEnrolled } from "../services/class-enrollment.service.js";
import {
	createEmbeddingProviderFromEnv,
	hasEmbeddingConfig,
} from "../services/ingestion/embedding-factory.js";
import { createChunkContextRetriever } from "../services/quiz/chunk-context-retriever.js";
import { createClassroomMetadataContextRetriever } from "../services/quiz/context-retriever.js";
import {
	findLatestClassQuiz,
	scoreAttempt,
} from "../services/quiz/generation.service.js";
import {
	EXPLANATION_MAX_LENGTH,
	EXPLANATION_MIN_LENGTH,
} from "../services/quiz/explanation-reviewer.js";
import {
	createExplanationReviewerFromEnv,
	createQuizGeneratorFromEnv,
} from "../services/quiz/generator-factory.js";
import {
	CERTAINTY_LEVELS,
	DEFAULT_QUIZ_QUESTION_COUNT,
	InsufficientContextError,
	QUIZ_QUESTION_COUNTS,
	type StoredQuizQuestion,
} from "../services/quiz/ports.js";
import {
	type QuestionSource,
	withSources,
} from "../services/quiz/question-source.js";
import { drawQuiz } from "../services/quiz/question-bank.service.js";
import { protectedProcedure, router } from "../trpc/index.js";
import { createRateLimiter } from "../utils/rate-limit.js";

const quizGenerationLimiter = createRateLimiter({
	maxRequests: 10,
	windowMs: 60_000,
});

const explanationLimiter = createRateLimiter({
	maxRequests: 10,
	windowMs: 60_000,
});
/** Limite da coluna seria maior, mas um dia já é mais do que qualquer quiz leva. */
const MAX_TIME_SPENT_SECONDS = 86_400;

/** O quiz é de revisão: o gabarito e a explicação vão junto, e o app decide quando mostrá-los. */
function toPublicQuestion(
	question: StoredQuizQuestion & { source: QuestionSource | null },
) {
	return {
		id: question.id,
		topic: question.topic,
		text: question.text,
		explanation: question.explanation,
		sourceExcerpt: question.sourceExcerpt,
		source: question.source,
		difficulty: question.difficulty ?? "medio",
		hint: question.hint,
		options: question.options.map((option) => ({
			id: option.id,
			text: option.text,
			correct: option.correct,
		})),
	};
}

export const quizRouter = router({
	getByClass: protectedProcedure
		.input(z.object({ classSessionId: z.string().uuid() }))
		.query(async ({ ctx, input }) => {
			await assertEnrolled(ctx, input.classSessionId);
			const quiz = await findLatestClassQuiz(ctx.db, input.classSessionId);
			if (!quiz) return null;
			return {
				...quiz,
				questionsJson: (
					await withSources(
						ctx.db,
						quiz.classSessionId,
						quiz.questionsJson as StoredQuizQuestion[],
					)
				).map(toPublicQuestion),
			};
		}),

	getById: protectedProcedure
		.input(z.object({ quizId: z.string().uuid() }))
		.query(async ({ ctx, input }) => {
			const [quiz] = await ctx.db
				.select()
				.from(quizzes)
				.where(eq(quizzes.id, input.quizId));
			if (!quiz) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Quiz não encontrado",
				});
			}
			await assertEnrolled(ctx, quiz.classSessionId, "Quiz não encontrado");
			return {
				...quiz,
				questionsJson: (
					await withSources(
						ctx.db,
						quiz.classSessionId,
						quiz.questionsJson as StoredQuizQuestion[],
					)
				).map(toPublicQuestion),
			};
		}),

	/**
	 * Sorteia um quiz do banco de perguntas da aula inteira ou de um único documento
	 * (`materialId`), sem repetir o que o aluno já respondeu.
	 */
	requestGeneration: protectedProcedure
		.input(
			z.object({
				classSessionId: z.string().uuid(),
				materialId: z.string().uuid().optional(),
				questionCount: z
					.literal(QUIZ_QUESTION_COUNTS)
					.default(DEFAULT_QUIZ_QUESTION_COUNT),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			if (!quizGenerationLimiter.check(ctx.user.id)) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: "Muitas solicitações de quiz. Aguarde um minuto e tente novamente.",
				});
			}
			await assertEnrolled(ctx, input.classSessionId);

			let scopeLabel = "Todos os materiais";
			if (input.materialId) {
				const [material] = await ctx.db
					.select()
					.from(courseMaterials)
					.where(eq(courseMaterials.id, input.materialId));
				if (!material || material.classSessionId !== input.classSessionId) {
					throw new TRPCError({
						code: "NOT_FOUND",
						message: "Documento não encontrado nesta aula.",
					});
				}
				if (!hasEmbeddingConfig()) {
					throw new TRPCError({
						code: "PRECONDITION_FAILED",
						message: "Quiz de um único documento exige a leitura dos PDFs.",
					});
				}
				scopeLabel = material.title;
			}

			try {
				const quiz = await drawQuiz(
					ctx.db,
					{
						contextRetriever: hasEmbeddingConfig()
							? createChunkContextRetriever(
									ctx.db,
									createEmbeddingProviderFromEnv(),
								)
							: createClassroomMetadataContextRetriever(ctx.db),
						quizGenerator: createQuizGeneratorFromEnv(),
						onTopUpError: (err) =>
							ctx.req.log?.error({ err }, "Falha ao completar o banco de perguntas"),
					},
					{
						userId: ctx.user.id,
						classSessionId: input.classSessionId,
						materialId: input.materialId ?? null,
						scopeLabel,
						count: input.questionCount,
					},
				);
				return { quizId: quiz.id };
			} catch (cause) {
				if (cause instanceof InsufficientContextError) {
					throw new TRPCError({
						code: "PRECONDITION_FAILED",
						message: cause.message,
					});
				}
				ctx.req.log?.error({ err: cause }, "Falha ao gerar o quiz");
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Não foi possível gerar o quiz. Tente novamente.",
				});
			}
		}),

	/**
	 * Compara a explicação do aluno com o material da pergunta. O texto vai ao provedor de IA
	 * e volta; não é guardado no banco nem no registro do servidor.
	 */
	reviewExplanation: protectedProcedure
		.input(
			z.object({
				quizId: z.string().uuid(),
				questionId: z.string().min(1).max(128),
				text: z
					.string()
					.trim()
					.min(EXPLANATION_MIN_LENGTH)
					.max(EXPLANATION_MAX_LENGTH),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			if (!explanationLimiter.check(ctx.user.id)) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: "Muitas comparações seguidas. Aguarde um minuto.",
				});
			}
			const [quiz] = await ctx.db
				.select()
				.from(quizzes)
				.where(eq(quizzes.id, input.quizId));
			if (!quiz) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Quiz não encontrado",
				});
			}
			await assertEnrolled(ctx, quiz.classSessionId, "Quiz não encontrado");
			const question = (quiz.questionsJson as StoredQuizQuestion[]).find(
				(q) => q.id === input.questionId,
			);
			if (!question) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Pergunta não encontrada",
				});
			}
			const reviewer = createExplanationReviewerFromEnv();
			if (!reviewer) {
				throw new TRPCError({
					code: "PRECONDITION_FAILED",
					message: "A comparação por IA não está ligada neste servidor.",
				});
			}
			try {
				return await reviewer.review(question, input.text);
			} catch (cause) {
				// Só o nome: a mensagem do provedor pode repetir o texto do aluno.
				ctx.req.log?.error(
					{ error: cause instanceof Error ? cause.name : "desconhecido" },
					"Falha ao comparar a explicação",
				);
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Não foi possível comparar agora.",
				});
			}
		}),

	submitAttempt: protectedProcedure
		.input(
			z.object({
				quizId: z.string().uuid(),
				answers: z
					.array(
						z.object({
							questionId: z.string().min(1).max(128),
							optionId: z.string().min(1).max(128),
							certainty: z.enum(CERTAINTY_LEVELS).optional(),
						}),
					)
					.max(100),
				// Corta em vez de recusar: um quiz esquecido aberto não pode perder as respostas.
				timeSpentSeconds: z
					.number()
					.int()
					.nonnegative()
					.transform((seconds) => Math.min(seconds, MAX_TIME_SPENT_SECONDS)),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			const [quiz] = await ctx.db
				.select()
				.from(quizzes)
				.where(eq(quizzes.id, input.quizId));
			if (!quiz) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Quiz não encontrado",
				});
			}
			await assertEnrolled(ctx, quiz.classSessionId, "Quiz não encontrado");

			const questions = quiz.questionsJson as StoredQuizQuestion[];
			const validQuestionIds = new Set(questions.map((q) => q.id));
			const filteredAnswers = input.answers.filter((a) =>
				validQuestionIds.has(a.questionId),
			);
			const { score, correct, total, results } = scoreAttempt(
				questions,
				filteredAnswers,
			);

			const [attempt] = await ctx.db
				.insert(quizAttempts)
				.values({
					quizId: input.quizId,
					userId: ctx.user.id,
					score: String(score),
					answersJson: filteredAnswers,
					timeSpentSeconds: input.timeSpentSeconds,
				})
				.returning();

			if (!attempt) {
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Falha ao salvar a tentativa",
				});
			}

			return { attemptId: attempt.id, score, correct, total, results };
		}),
});
