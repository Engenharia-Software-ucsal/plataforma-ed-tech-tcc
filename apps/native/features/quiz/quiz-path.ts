import type { QuizDifficulty, TrpcQuizQuestion } from "@/utils/trpc";

const LEVELS: readonly QuizDifficulty[] = ["facil", "medio", "dificil"];

function rank(question: TrpcQuizQuestion): number {
	// Quizzes antigos não trazem o nível: todos foram feitos como médios.
	return LEVELS.indexOf(question.difficulty ?? "medio");
}

/** Do mais fácil ao mais difícil, sem mudar a ordem dentro do mesmo nível. */
export function easiestFirst(
	questions: TrpcQuizQuestion[],
): TrpcQuizQuestion[] {
	return [...questions].sort((a, b) => rank(a) - rank(b));
}

/** Acertar sabendo sobe um nível, errar ou travar desce, acertar no chute mantém. */
export type LastAnswer = "sabia" | "chutou" | "errou";
const STEP: Record<LastAnswer, number> = { sabia: 1, chutou: 0, errou: -1 };

/**
 * Reordena o que falta conforme a última resposta. As perguntas são sempre as mesmas; só
 * muda qual vem agora. Tudo acontece no celular.
 */
export function reorderRemaining(
	questions: TrpcQuizQuestion[],
	index: number,
	last: LastAnswer,
): TrpcQuizQuestion[] {
	const current = questions[index];
	const remaining = questions.slice(index + 1);
	if (!current || remaining.length < 2) return questions;
	const wanted = Math.min(Math.max(rank(current) + STEP[last], 0), 2);
	const distance = (q: TrpcQuizQuestion) => Math.abs(rank(q) - wanted);
	const next = remaining.reduce((best, q) =>
		distance(q) < distance(best) ? q : best,
	);
	return [
		...questions.slice(0, index + 1),
		next,
		...remaining.filter((q) => q !== next),
	];
}
