import {
	BANK_MAX_QUESTIONS,
	BANK_MIN_QUESTIONS,
	QUESTIONS_PER_CHUNK,
	type StoredQuizQuestion,
} from "./ports.js";

/** Meta do banco pela quantidade de texto: página e número de arquivos enganam. */
export function targetQuestionsFor(chunkCount: number): number {
	return Math.min(
		Math.max(chunkCount * QUESTIONS_PER_CHUNK, BANK_MIN_QUESTIONS),
		BANK_MAX_QUESTIONS,
	);
}

function words(text: string): string[] {
	return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** `size` itens espalhados pela lista toda, na ordem original. */
function spread<T>(items: T[], size: number): T[] {
	if (items.length <= size) return items;
	const step = items.length / size;
	return Array.from(
		{ length: size },
		(_, i) => items[Math.floor(i * step)] as T,
	);
}

/**
 * Trechos para a próxima leva de `count` perguntas: primeiro os que ainda renderam menos
 * perguntas, para cada leva falar de uma parte diferente do material.
 */
export function chunksForBatch(
	context: string[],
	questions: Array<Pick<StoredQuizQuestion, "sourceExcerpt">>,
	count: number,
): string[] {
	const size = Math.ceil(count / QUESTIONS_PER_CHUNK);
	const excerpts = questions
		.map((q) => words(q.sourceExcerpt).join(" "))
		.filter(Boolean);
	const uses = context.map((chunk) => {
		const text = ` ${words(chunk).join(" ")} `;
		return excerpts.filter((excerpt) => text.includes(` ${excerpt} `)).length;
	});

	const picked: number[] = [];
	for (const level of [...new Set(uses)].sort((a, b) => a - b)) {
		const sameUse = context.map((_, i) => i).filter((i) => uses[i] === level);
		picked.push(...spread(sameUse, size - picked.length));
		if (picked.length >= size) break;
	}
	return picked.sort((a, b) => a - b).map((i) => context[i] as string);
}

// Palavras que aparecem em quase todo enunciado e não dizem de que ele trata.
const COMMON_WORDS = new Set(
	"a o as os um uma de do da dos das em no na nos nas e ou que qual quais é são para por com se ao à como segundo acordo material".split(
		" ",
	),
);

function similarity(a: string, b: string): number {
	const meaningful = (text: string) =>
		new Set(words(text).filter((w) => !COMMON_WORDS.has(w)));
	const left = meaningful(a);
	const right = meaningful(b);
	const shared = [...left].filter((w) => right.has(w)).length;
	const total = left.size + right.size - shared;
	return total === 0 ? 1 : shared / total;
}

type Comparable = Pick<StoredQuizQuestion, "text" | "options">;

/** Quase o mesmo enunciado, ou enunciado próximo com a mesma resposta certa. */
export function isSameQuestion(a: Comparable, b: Comparable): boolean {
	const text = similarity(a.text, b.text);
	if (text >= 0.8) return true;
	const answerOf = (q: Comparable) =>
		q.options.find((o) => o.correct)?.text ?? "";
	return text >= 0.5 && similarity(answerOf(a), answerOf(b)) >= 0.8;
}

/** As de `fresh` que não repetem as de `existing` nem umas às outras. */
export function withoutRepeats(
	fresh: StoredQuizQuestion[],
	existing: StoredQuizQuestion[],
): StoredQuizQuestion[] {
	const kept: StoredQuizQuestion[] = [];
	for (const question of fresh) {
		if (![...existing, ...kept].some((q) => isSameQuestion(q, question))) {
			kept.push(question);
		}
	}
	return kept;
}
