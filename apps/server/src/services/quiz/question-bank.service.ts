import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import {
	courseMaterials,
	questionBanks,
	quizAttempts,
	quizzes,
} from "../../db/schema/index.js";
import { isStudyMaterial } from "../study-material.js";
import { SAMPLE_GENERATOR_ID } from "./fake-generator.js";
import {
	BATCH_MAX_QUESTIONS,
	BATCH_MIN_QUESTIONS,
	type ContextRetriever,
	type QuizGenerator,
	type QuizQuestionDraft,
	DEFAULT_QUIZ_QUESTION_COUNT,
	QUIZ_QUESTION_COUNTS,
	type QuizDifficulty,
	type StoredAnswer,
	type StoredQuizQuestion,
} from "./ports.js";
import {
	LEVELS,
	type LevelMix,
	levelOf,
	missingByLevel,
	quizMix,
	splitByLevel,
	studentLevel,
} from "./difficulty.js";
import {
	chunksForBatch,
	targetQuestionsFor,
	withoutRepeats,
} from "./question-planning.js";
import { findSource } from "./question-source.js";

const MAX_QUESTIONS_IN_BANK = 60;
/** Tentativas, de qualquer aula, em que se procura o desempenho recente. */
const RECENT_ATTEMPTS = 20;
const TOP_UP_MAX_BATCHES = 3;
/** A IA nem sempre acerta a conta dos níveis; por uma ou duas perguntas não vale outro pedido. */
const MIN_WORTH_ASKING = 3;
/** Depois de uma falha (ex.: sem créditos), espera antes de tentar completar de novo. */
const TOP_UP_RETRY_MS = 10 * 60_000;
const inFlightBanks = new Map<string, Promise<typeof questionBanks.$inferSelect>>();

export type BankScope = {
	classSessionId: string;
	/** Nulo = todos os materiais da aula. */
	materialId: string | null;
};

type Deps = {
	contextRetriever: ContextRetriever;
	quizGenerator: QuizGenerator;
	/** Completar o banco falha sem afetar o quiz; isto só registra o motivo. */
	onTopUpError?: (error: unknown) => void;
};

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j] as T, result[i] as T];
	}
	return result;
}

function toStoredQuestions(drafts: QuizQuestionDraft[]): StoredQuizQuestion[] {
	return drafts.map((draft) => ({
		id: randomUUID(),
		topic: draft.topic,
		text: draft.text,
		explanation: draft.explanation,
		sourceExcerpt: draft.sourceExcerpt,
		...(draft.sourceTitle ? { sourceTitle: draft.sourceTitle } : {}),
		...(draft.difficulty ? { difficulty: draft.difficulty } : {}),
		...(draft.hint ? { hint: draft.hint } : {}),
		options: draft.options.map((option) => ({
			id: randomUUID(),
			text: option.text,
			correct: option.correct,
		})),
	}));
}

/** Pede uma leva à IA, já sem as perguntas que repetem as de `existing`. */
async function generateBatch(
	deps: Deps,
	context: string[],
	existing: StoredQuizQuestion[],
	{ min, mix }: { min: number; mix: LevelMix },
): Promise<StoredQuizQuestion[]> {
	const max = LEVELS.reduce((sum, level) => sum + mix[level], 0);
	const drafts = await deps.quizGenerator.generate({
		context: chunksForBatch(context, existing, max),
		minQuestions: min,
		maxQuestions: max,
		mix,
		avoid: existing.map((q) => q.text),
	});
	const questions = toStoredQuestions(drafts);
	// As perguntas de exemplo são iguais de propósito.
	return deps.quizGenerator.id === SAMPLE_GENERATOR_ID
		? questions
		: withoutRepeats(questions, existing);
}

/** A leva que o aluno espera na tela. O que faltar para a meta vem em segundo plano. */
async function generateFirstBatch(
	deps: Deps,
	classSessionId: string,
	materialIds: string[] | undefined,
	existing: StoredQuizQuestion[],
): Promise<StoredQuizQuestion[]> {
	const context = await deps.contextRetriever.getContext(classSessionId, {
		materialIds,
	});
	const size = Math.min(targetQuestionsFor(context.length), BATCH_MAX_QUESTIONS);
	return generateBatch(deps, context, existing, {
		min: BATCH_MIN_QUESTIONS,
		mix: missingByLevel(size, []),
	});
}

const runningTopUps = new Map<string, Promise<void>>();
const failedTopUpAt = new Map<string, number>();

/** Espera o que está sendo completado em segundo plano (usado nos testes). */
export async function topUpsSettled(): Promise<void> {
	await Promise.all(runningTopUps.values());
}

/**
 * Completa o banco até a meta sem segurar o aluno. Serve também para os bancos antigos, que
 * nasceram menores. Terminado, marca as perguntas para não gastar IA de novo; perguntas de
 * documentos novos chegam sem a marca e a conta é refeita.
 */
function scheduleTopUp(
	db: any,
	deps: Deps,
	scope: BankScope,
	bank: typeof questionBanks.$inferSelect,
) {
	const questions = bank.questionsJson as StoredQuizQuestion[];
	if (deps.quizGenerator.id === SAMPLE_GENERATOR_ID) return;
	if (questions.every((q) => q.bankComplete)) return;
	if (runningTopUps.has(bank.id)) return;
	const failedAt = failedTopUpAt.get(bank.id);
	if (failedAt && Date.now() - failedAt < TOP_UP_RETRY_MS) return;

	const task = topUpBank(db, deps, scope, bank.id)
		.then(() => {
			failedTopUpAt.delete(bank.id);
		})
		.catch((error: unknown) => {
			failedTopUpAt.set(bank.id, Date.now());
			deps.onTopUpError?.(error);
		})
		.finally(() => {
			runningTopUps.delete(bank.id);
		});
	runningTopUps.set(bank.id, task);
}

async function topUpBank(
	db: any,
	deps: Deps,
	scope: BankScope,
	bankId: string,
): Promise<void> {
	const materials: Array<typeof courseMaterials.$inferSelect> = await db
		.select()
		.from(courseMaterials)
		.where(eq(courseMaterials.classSessionId, scope.classSessionId));
	// Sempre relido: outro processo pode ter somado perguntas enquanto a IA respondia.
	const current = async () => {
		const [row]: Array<typeof questionBanks.$inferSelect> = await db
			.select()
			.from(questionBanks)
			.where(eq(questionBanks.id, bankId));
		return row
			? dropNoticeQuestions(row.questionsJson as StoredQuizQuestion[], materials)
			: null;
	};
	const save = (questionsJson: StoredQuizQuestion[]) =>
		db
			.update(questionBanks)
			.set({ questionsJson, updatedAt: new Date() })
			.where(eq(questionBanks.id, bankId));

	const context = await deps.contextRetriever.getContext(scope.classSessionId, {
		materialIds: scope.materialId ? [scope.materialId] : undefined,
	});
	const target = targetQuestionsFor(context.length);

	for (let batch = 0; batch < TOP_UP_MAX_BATCHES; batch++) {
		const existing = await current();
		if (!existing) return;
		// Um banco antigo cheio de perguntas médias ainda recebe as fáceis e as difíceis.
		const missing = missingByLevel(target, existing);
		const total = LEVELS.reduce((sum, level) => sum + missing[level], 0);
		if (total < MIN_WORTH_ASKING) break;
		const fresh = await generateBatch(deps, context, existing, {
			min: 1,
			mix: splitByLevel(Math.min(total, BATCH_MAX_QUESTIONS), missing),
		});
		const latest = await current();
		if (!latest) return;
		const added = withoutRepeats(fresh, latest);
		// Só veio repetida: o material não rende mais.
		if (added.length === 0) break;
		await save([...latest, ...added]);
	}

	const done = await current();
	if (done) await save(done.map((q) => ({ ...q, bankComplete: true as const })));
}

/** Tira as perguntas que saíram de avisos ou atividades: falam de prazo e sala, não da matéria. */
export function dropNoticeQuestions(
	questions: StoredQuizQuestion[],
	materials: Array<typeof courseMaterials.$inferSelect>,
): StoredQuizQuestion[] {
	const notices = materials
		.filter((m) => !isStudyMaterial(m))
		.map((m) => ({
			id: m.id,
			title: m.title,
			url: m.fileUrl,
			texts: m.summary ? [m.summary] : [],
		}));
	return questions.filter((question) => !findSource(question, notices));
}

/**
 * Banco mais novo do escopo. O banco de dados é compartilhado e pode ter perguntas feitas a
 * partir de avisos: elas saem, e um banco que fica sem o bastante para um quiz não vale.
 */
async function findBank(
	db: any,
	scope: BankScope,
	ignoreSample: boolean,
	materials: Array<typeof courseMaterials.$inferSelect>,
): Promise<typeof questionBanks.$inferSelect | null> {
	const banks: Array<typeof questionBanks.$inferSelect> = await db
		.select()
		.from(questionBanks)
		.where(eq(questionBanks.classSessionId, scope.classSessionId));

	return (
		banks
			.filter((b) => (b.courseMaterialId ?? null) === scope.materialId)
			.filter((b) => !(ignoreSample && b.generator === SAMPLE_GENERATOR_ID))
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.map((bank) => {
				const all = bank.questionsJson as StoredQuizQuestion[];
				const kept = dropNoticeQuestions(all, materials);
				const dropped = kept.length < all.length;
				return dropped && kept.length < QUIZ_QUESTION_COUNTS[0]
					? null
					: { ...bank, questionsJson: kept };
			})
			.find((bank) => bank !== null) ?? null
	);
}

/**
 * Devolve o banco de perguntas do escopo, gerando-o na primeira vez. Quando PDFs da
 * aula foram lidos depois da última geração, gera perguntas novas só deles e soma ao banco.
 */
export async function ensureBank(
	db: any,
	deps: Deps,
	scope: BankScope,
): Promise<typeof questionBanks.$inferSelect> {
	const scopeKey = `${scope.classSessionId}::${scope.materialId ?? "all"}`;
	const existingFlight = inFlightBanks.get(scopeKey);
	if (existingFlight) {
		return existingFlight;
	}

	const task = ensureBankInternal(db, deps, scope)
		.then((bank) => {
			scheduleTopUp(db, deps, scope, bank);
			return bank;
		})
		.finally(() => {
			inFlightBanks.delete(scopeKey);
		});
	inFlightBanks.set(scopeKey, task);
	return task;
}

async function ensureBankInternal(
	db: any,
	deps: Deps,
	scope: BankScope,
): Promise<typeof questionBanks.$inferSelect> {
	const realAi = deps.quizGenerator.id !== SAMPLE_GENERATOR_ID;
	const materials: Array<typeof courseMaterials.$inferSelect> = await db
		.select()
		.from(courseMaterials)
		.where(eq(courseMaterials.classSessionId, scope.classSessionId));

	const inScope = scope.materialId
		? materials.filter((m) => m.id === scope.materialId)
		: materials;
	const ingested = inScope.filter((m) => m.ingestionStatus === "ready" && m.ingestedAt);
	const latest = ingested.reduce<Date | null>(
		(max, m) => (!max || (m.ingestedAt as Date) > max ? (m.ingestedAt as Date) : max),
		null,
	);

	const bank = await findBank(db, scope, realAi, materials);

	if (!bank) {
		const questions = await generateFirstBatch(
			deps,
			scope.classSessionId,
			scope.materialId ? [scope.materialId] : undefined,
			[],
		);
		const [created] = await db
			.insert(questionBanks)
			.values({
				classSessionId: scope.classSessionId,
				courseMaterialId: scope.materialId,
				generator: deps.quizGenerator.id,
				questionsJson: questions,
				sourceIngestedAt: latest,
			})
			.returning();
		return created;
	}

	const covered = bank.sourceIngestedAt;
	const newer = ingested.filter((m) => !covered || (m.ingestedAt as Date) > covered);
	if (scope.materialId || !latest || newer.length === 0) return bank;
	// Os dois gravam a lista inteira: ao mesmo tempo, um apagaria o que o outro somou.
	if (runningTopUps.has(bank.id)) return bank;

	try {
		const existing = bank.questionsJson as StoredQuizQuestion[];
		const fresh = await generateFirstBatch(
			deps,
			scope.classSessionId,
			newer.map((m) => m.id),
			existing,
		);
		const merged = [
			...existing,
			...fresh,
		].slice(-MAX_QUESTIONS_IN_BANK);

		const [updated] = await db
			.update(questionBanks)
			.set({ questionsJson: merged, sourceIngestedAt: latest, updatedAt: new Date() })
			.where(eq(questionBanks.id, bank.id))
			.returning();
		return updated ?? bank;
	} catch {
		// Falha ao ampliar o banco não impede o quiz: usa as perguntas que já existem e tenta de novo depois.
		return bank;
	}
}

/** IDs das perguntas que o aluno já respondeu em qualquer quiz. */
export async function seenQuestionIds(db: any, userId: string): Promise<Set<string>> {
	return answeredIn(await attemptsOf(db, userId));
}

type Attempt = typeof quizAttempts.$inferSelect;

async function attemptsOf(db: any, userId: string): Promise<Attempt[]> {
	return db.select().from(quizAttempts).where(eq(quizAttempts.userId, userId));
}

function answeredIn(attempts: Attempt[]): Set<string> {
	return new Set(
		attempts.flatMap((attempt) =>
			((attempt.answersJson as StoredAnswer[]) ?? []).map((a) => a.questionId),
		),
	);
}

/** Nível do aluno nesta aula. Olha só as tentativas recentes; sem nenhuma, vale o médio. */
async function levelInClass(
	db: any,
	classSessionId: string,
	attempts: Attempt[],
): Promise<QuizDifficulty> {
	const recent = [...attempts]
		.filter((a) => a.createdAt)
		.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
		.slice(0, RECENT_ATTEMPTS);
	if (recent.length === 0) return "medio";
	const taken: Array<typeof quizzes.$inferSelect> = await db
		.select()
		.from(quizzes)
		.where(
			inArray(
				quizzes.id,
				recent.map((a) => a.quizId),
			),
		);
	return studentLevel(
		recent.flatMap((attempt) => {
			const quiz = taken.find((q) => q.id === attempt.quizId);
			return quiz?.classSessionId === classSessionId
				? [
						{
							questions: quiz.questionsJson as StoredQuizQuestion[],
							answers: (attempt.answersJson as StoredAnswer[]) ?? [],
						},
					]
				: [];
		}),
	);
}

/**
 * Sorteia `count` perguntas na mistura de níveis do aluno, da mais fácil para a mais difícil.
 * Não repetir vale mais que o nível: se faltar inédita de um nível, entra inédita de outro.
 */
export function pickQuestions(
	bank: StoredQuizQuestion[],
	seen: Set<string>,
	count: number,
	level: QuizDifficulty = "medio",
	random: () => number = Math.random,
): StoredQuizQuestion[] {
	const mix = quizMix(count, level);
	const distance = (q: StoredQuizQuestion) =>
		Math.abs(LEVELS.indexOf(levelOf(q)) - LEVELS.indexOf(level));
	const picked: StoredQuizQuestion[] = [];

	for (const pool of [
		bank.filter((q) => !seen.has(q.id)),
		bank.filter((q) => seen.has(q.id)),
	]) {
		const shuffled = shuffle(pool, random);
		for (const wanted of LEVELS) {
			const missing = mix[wanted] - picked.filter((q) => levelOf(q) === wanted).length;
			const room = Math.min(missing, count - picked.length);
			if (room > 0) {
				picked.push(...shuffled.filter((q) => levelOf(q) === wanted).slice(0, room));
			}
		}
		const rest = shuffled
			.filter((q) => !picked.includes(q))
			.sort((a, b) => distance(a) - distance(b));
		picked.push(...rest.slice(0, count - picked.length));
	}
	return picked.sort((a, b) => LEVELS.indexOf(levelOf(a)) - LEVELS.indexOf(levelOf(b)));
}

export async function drawQuiz(
	db: any,
	deps: Deps,
	input: BankScope & { userId: string; scopeLabel: string; count?: number },
): Promise<typeof quizzes.$inferSelect> {
	const bank = await ensureBank(db, deps, input);
	const attempts = await attemptsOf(db, input.userId);
	const level = await levelInClass(db, input.classSessionId, attempts);

	const questionsJson = pickQuestions(
		bank.questionsJson as StoredQuizQuestion[],
		answeredIn(attempts),
		input.count ?? DEFAULT_QUIZ_QUESTION_COUNT,
		level,
	).map(({ bankComplete: _bankComplete, ...question }) => ({
		...question,
		...(input.materialId ? { materialId: input.materialId } : {}),
		options: shuffle(question.options),
	}));

	const [created] = await db
		.insert(quizzes)
		.values({
			classSessionId: input.classSessionId,
			title: `Quiz de revisão · ${input.scopeLabel} · ${new Date().toLocaleDateString("pt-BR")}`,
			difficulty: level,
			questionsJson,
		})
		.returning();

	return created;
}
