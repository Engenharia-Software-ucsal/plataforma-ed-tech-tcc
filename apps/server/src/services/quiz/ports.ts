/**
 * Portas (interfaces) do pipeline de geração de quiz.
 *
 * Nenhum provedor concreto de IA está escolhido ainda — tudo aqui é
 * agnóstico de propósito. Ver docs/superpowers/specs/2026-11-05-quiz-rag-generation-design.md
 */

export type QuizDifficulty = "facil" | "medio" | "dificil";

export type QuizOptionDraft = {
	text: string;
	correct: boolean;
};

export type QuizQuestionDraft = {
	topic: string;
	text: string;
	options: QuizOptionDraft[]; // exatamente 1 com correct = true
	explanation: string;
	sourceExcerpt: string;
	/** Título do documento, como a IA informou. Só vale se existir na aula. */
	sourceTitle?: string;
	/** Ausente nas perguntas antigas, que eram todas médias. */
	difficulty?: QuizDifficulty;
	/** Pista que ajuda a lembrar sem entregar a resposta. */
	hint?: string;
};

/**
 * Shape persistido em `quizzes.questionsJson`. Cada pergunta/opção ganha um
 * id estável para o cliente referenciar na submissão, sem expor qual é a
 * correta antes de o aluno responder (ver `toPublicQuestion` no router).
 */
export type StoredQuizQuestion = {
	/** O banco já foi completado com esta pergunta nele: não gasta IA de novo. */
	bankComplete?: true;
	id: string;
	topic: string;
	text: string;
	options: Array<{ id: string; text: string; correct: boolean }>;
	explanation: string;
	sourceExcerpt: string;
	sourceTitle?: string;
	difficulty?: QuizDifficulty;
	hint?: string;
	/** Preenchido quando o quiz foi pedido para um único documento. */
	materialId?: string;
};

/** A aula não tem material suficiente para o gerador montar um quiz. */
export class InsufficientContextError extends Error {
	constructor(message = "A aula ainda não tem material para gerar o quiz.") {
		super(message);
		this.name = "InsufficientContextError";
	}
}

/**
 * Tamanho do banco de perguntas: cerca de 3 por trecho do material, de 10 a 40. A IA gera em
 * levas de até 20; a primeira vale o quiz na hora e o resto é completado em segundo plano.
 */
export const QUESTIONS_PER_CHUNK = 3;
export const BANK_MIN_QUESTIONS = 10;
export const BANK_MAX_QUESTIONS = 40;
export const BATCH_MAX_QUESTIONS = 20;
/** Menos que isto na primeira leva é erro da IA; acima, o quiz funciona mesmo sem bater a meta. */
export const BATCH_MIN_QUESTIONS = 5;

/** Rápido, padrão e completo. O aluno escolhe no app; sem escolha, vale o padrão. */
export const QUIZ_QUESTION_COUNTS = [3, 5, 10] as const;
export type QuizQuestionCount = (typeof QUIZ_QUESTION_COUNTS)[number];
export const DEFAULT_QUIZ_QUESTION_COUNT: QuizQuestionCount = 5;

/** Quanta certeza o aluno declarou antes de conferir a resposta. */
export const CERTAINTY_LEVELS = ["chute", "acho", "certeza"] as const;
export type Certainty = (typeof CERTAINTY_LEVELS)[number];

/** Shape persistido em `quiz_attempts.answersJson`. Respostas antigas não têm `certainty`. */
export type StoredAnswer = {
	questionId: string;
	optionId: string;
	certainty?: Certainty;
};

export interface ContextRetriever {
	/**
	 * `materialIds` restringe o contexto a esses documentos; sem ele, vale a aula inteira.
	 * Hoje há duas implementações: textos das postagens do Classroom e trechos dos PDFs.
	 */
	getContext(
		classSessionId: string,
		opts?: { materialIds?: string[] },
	): Promise<string[]>;
}

export interface QuizGenerator {
	/** "provedor:modelo" (ou "sample"), gravado junto das perguntas geradas. */
	readonly id: string;
	generate(input: {
		context: string[];
		minQuestions: number;
		maxQuestions: number;
		/** Quantas perguntas de cada nível; a soma é `maxQuestions`. */
		mix: Record<QuizDifficulty, number>;
		/** Enunciados que já existem, para a IA não repetir. */
		avoid?: string[];
	}): Promise<QuizQuestionDraft[]>;
}
