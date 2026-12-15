import { scoreAttempt } from "./generation.service.js";
import type { QuizDifficulty, StoredAnswer, StoredQuizQuestion } from "./ports.js";

export type LevelMix = Record<QuizDifficulty, number>;

/** Do mais fácil ao mais difícil: é também a ordem em que o quiz é entregue. */
export const LEVELS: readonly QuizDifficulty[] = ["facil", "medio", "dificil"];

/** Divisão do banco inteiro. Como as de baixo, é decisão de design, não número de estudo. */
const BANK_SHARES: LevelMix = { facil: 0.25, medio: 0.45, dificil: 0.3 };

/** Divisão de cada quiz conforme o nível do aluno na matéria. */
const QUIZ_SHARES: Record<QuizDifficulty, LevelMix> = {
	facil: { facil: 0.4, medio: 0.6, dificil: 0 },
	medio: { facil: 0.2, medio: 0.6, dificil: 0.2 },
	dificil: { facil: 0, medio: 0.4, dificil: 0.6 },
};

const RAISE_AT = 0.8;
const LOWER_BELOW = 0.5;
const ATTEMPTS_CONSIDERED = 2;

/** Perguntas antigas não têm nível: todas foram pedidas como médias. */
export function levelOf(question: Pick<StoredQuizQuestion, "difficulty">): QuizDifficulty {
	return question.difficulty ?? "medio";
}

/** Reparte `count` na proporção dos pesos, em números inteiros que somam `count`. */
export function splitByLevel(count: number, weights: LevelMix): LevelMix {
	const total = LEVELS.reduce((sum, level) => sum + weights[level], 0);
	const exact = LEVELS.map((level) => ({
		level,
		value: total === 0 ? 0 : (count * weights[level]) / total,
	}));
	const mix = Object.fromEntries(
		exact.map(({ level, value }) => [level, Math.floor(value)]),
	) as LevelMix;
	let left = total === 0 ? 0 : count - LEVELS.reduce((sum, level) => sum + mix[level], 0);
	for (const { level } of exact.sort((a, b) => (b.value % 1) - (a.value % 1))) {
		if (left-- <= 0) break;
		mix[level]++;
	}
	return mix;
}

export const quizMix = (count: number, level: QuizDifficulty) =>
	splitByLevel(count, QUIZ_SHARES[level]);

/** Quantas perguntas de cada nível faltam para o banco chegar à meta já equilibrado. */
export function missingByLevel(
	target: number,
	existing: StoredQuizQuestion[],
): LevelMix {
	const wanted = splitByLevel(target, BANK_SHARES);
	for (const question of existing) {
		const level = levelOf(question);
		wanted[level] = Math.max(0, wanted[level] - 1);
	}
	return wanted;
}

/**
 * Nível do aluno na matéria pelas duas últimas tentativas. Vale igual para todos: o servidor
 * não sabe, nem recebe, se o aluno é neurodivergente. Acerto no chute não faz subir.
 * `attempts` vem da mais nova para a mais antiga.
 */
export function studentLevel(
	attempts: Array<{ questions: StoredQuizQuestion[]; answers: StoredAnswer[] }>,
): QuizDifficulty {
	let total = 0;
	let correct = 0;
	let solid = 0;
	for (const { questions, answers } of attempts.slice(0, ATTEMPTS_CONSIDERED)) {
		total += questions.length;
		correct += scoreAttempt(questions, answers).correct;
		solid += scoreAttempt(
			questions,
			answers.filter((a) => a.certainty !== "chute"),
		).correct;
	}
	if (total === 0) return "medio";
	if (correct / total < LOWER_BELOW) return "facil";
	return solid / total >= RAISE_AT ? "dificil" : "medio";
}
