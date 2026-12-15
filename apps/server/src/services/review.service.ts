import { desc, eq, inArray } from "drizzle-orm";
import { courseMaterials, quizAttempts, quizzes } from "../db/schema/index.js";
import { dayNumber } from "../utils/school-day.js";
import { listClassesForUser } from "./class-enrollment.service.js";
import { scoreAttempt } from "./quiz/generation.service.js";
import {
	type StoredAnswer,
	type StoredQuizQuestion,
} from "./quiz/ports.js";
import { isStudyMaterial } from "./study-material.js";

/** Dias até a próxima revisão, em cada degrau. */
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30] as const;
const GOOD_SCORE = 80;
const WEAK_SCORE = 50;
const MAX_TOPICS = 2;

/**
 * Dia em que a aula volta para revisão, a partir das tentativas em ordem de data.
 * Acertar 80% ou mais sobe um degrau, menos de 50% recomeça e o meio-termo repete o
 * degrau. Acertar antes da data marcada não adianta nada: o que fixa é o espaçamento.
 * `solidScore` é a nota sem os acertos no chute: eles não derrubam, mas também não sobem.
 */
export function nextReviewDay(
	attempts: Array<{ score: number; solidScore?: number; createdAt: Date }>,
): number | null {
	let step = 0;
	let dueDay: number | null = null;

	for (const { score, solidScore = score, createdAt } of attempts) {
		const day = dayNumber(createdAt);
		const early = dueDay !== null && day < dueDay;
		if (early && score >= WEAK_SCORE) continue;

		if (score < WEAK_SCORE) step = 0;
		else if (solidScore >= GOOD_SCORE && dueDay !== null) {
			step = Math.min(step + 1, REVIEW_INTERVALS_DAYS.length - 1);
		}
		dueDay = day + (REVIEW_INTERVALS_DAYS[step] as number);
	}
	return dueDay;
}

/** Nota contando só os acertos que não foram chute. */
function solidScoreOf(
	questions: StoredQuizQuestion[],
	answers: StoredAnswer[],
) {
	return scoreAttempt(
		questions,
		answers.filter((a) => a.certainty !== "chute"),
	).score;
}

/** Assuntos que valem rever, começando pelo erro com certeza, que é o mais enganoso. */
export function topicsToReview(
	questions: StoredQuizQuestion[],
	answers: StoredAnswer[],
): string[] {
	const certaintyOf = new Map(answers.map((a) => [a.questionId, a.certainty]));
	const { results } = scoreAttempt(questions, answers);
	const ranked = questions.flatMap((question, index) => {
		const certainty = certaintyOf.get(question.id);
		if (results[index]?.correct) {
			return certainty === "chute" ? [{ topic: question.topic, rank: 2 }] : [];
		}
		return [{ topic: question.topic, rank: certainty === "certeza" ? 0 : 1 }];
	});
	ranked.sort((a, b) => a.rank - b.rank);
	return [...new Set(ranked.map((r) => r.topic))].slice(0, MAX_TOPICS);
}

export type ReviewItem = {
	classSessionId: string;
	subject: string;
	/** due = está na hora; new = ainda sem quiz feito; scheduled = em dia. */
	status: "due" | "new" | "scheduled";
	/** Dias até a revisão. Zero ou negativo quando já está na hora; nulo se é a primeira. */
	dueInDays: number | null;
	last: {
		correct: number;
		total: number;
		daysAgo: number;
		/** Assuntos errados ou acertados no chute na última vez; antes, os errados com certeza. */
		topicsToReview: string[];
	} | null;
};

export type ReviewOverview = {
	items: ReviewItem[];
	/** Aulas diferentes em que o aluno já fez quiz hoje. */
	doneToday: number;
};

/**
 * O que revisar, calculado na hora a partir das tentativas do aluno.
 * Só entram aulas com documento que gere quiz; sem tentativa, só as do semestre atual.
 */
export async function getReviewOverview(
	db: any,
	userId: string,
	options: { requireReadPdf: boolean; now?: Date },
): Promise<ReviewOverview> {
	const today = dayNumber(options.now ?? new Date());
	const classes = await listClassesForUser(db, userId);
	const empty = {
		items: [],
		doneToday: 0,
	};
	if (classes.length === 0) return empty;

	const classIds = classes.map((c) => c.id);
	const attempts: Array<{
		classSessionId: string;
		score: string;
		answersJson: unknown;
		questionsJson: unknown;
		createdAt: Date;
	}> = await db
		.select({
			classSessionId: quizzes.classSessionId,
			score: quizAttempts.score,
			answersJson: quizAttempts.answersJson,
			questionsJson: quizzes.questionsJson,
			createdAt: quizAttempts.createdAt,
		})
		.from(quizAttempts)
		.innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
		.where(eq(quizAttempts.userId, userId))
		.orderBy(desc(quizAttempts.createdAt));

	const materials: Array<{
		classSessionId: string;
		materialType: string;
		ingestionStatus: string | null;
	}> = await db
		.select({
			classSessionId: courseMaterials.classSessionId,
			materialType: courseMaterials.materialType,
			ingestionStatus: courseMaterials.ingestionStatus,
		})
		.from(courseMaterials)
		.where(inArray(courseMaterials.classSessionId, classIds));
	const withMaterial = new Set(
		materials
			.filter(
				(m) =>
					isStudyMaterial(m) &&
					(!options.requireReadPdf || m.ingestionStatus === "ready"),
			)
			.map((m) => m.classSessionId),
	);
	const currentSemester = classes
		.map((c) => c.semester)
		.reduce((max, semester) => (semester > max ? semester : max));

	const doneToday = new Set<string>();
	const items: ReviewItem[] = [];
	for (const session of classes) {
		// Da mais nova para a mais antiga.
		const own = attempts.filter((a) => a.classSessionId === session.id);
		const latest = own[0];
		const hasMaterial = withMaterial.has(session.id);

		if (!latest) {
			if (session.semester === currentSemester && hasMaterial) {
				items.push({
					classSessionId: session.id,
					subject: session.subject,
					status: "new",
					dueInDays: null,
					last: null,
				});
			}
			continue;
		}

		const latestDay = dayNumber(latest.createdAt);
		if (latestDay === today) doneToday.add(session.id);
		if (!hasMaterial) continue;

		const questions = latest.questionsJson as StoredQuizQuestion[];
		const answers = latest.answersJson as StoredAnswer[];
		const { correct, total } = scoreAttempt(questions, answers);
		const dueDay = nextReviewDay(
			[...own].reverse().map((a) => ({
				score: Number(a.score),
				solidScore: solidScoreOf(
					a.questionsJson as StoredQuizQuestion[],
					a.answersJson as StoredAnswer[],
				),
				createdAt: a.createdAt,
			})),
		) as number;

		items.push({
			classSessionId: session.id,
			subject: session.subject,
			status: dueDay <= today ? "due" : "scheduled",
			dueInDays: dueDay - today,
			last: {
				correct,
				total,
				daysAgo: today - latestDay,
				topicsToReview: topicsToReview(questions, answers),
			},
		});
	}

	const order = { due: 0, new: 1, scheduled: 2 };
	items.sort(
		(a, b) =>
			order[a.status] - order[b.status] ||
			(a.dueInDays ?? 0) - (b.dueInDays ?? 0) ||
			a.subject.localeCompare(b.subject, "pt-BR"),
	);

	return { ...empty, items, doneToday: doneToday.size };
}
