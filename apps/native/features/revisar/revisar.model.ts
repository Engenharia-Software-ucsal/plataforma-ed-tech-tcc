export type ReviewStatus = "due" | "new" | "scheduled";

/** Uma aula a revisar, calculada pelo servidor a partir das respostas do aluno. */
export type ReviewItem = {
	classSessionId: string;
	subject: string;
	status: ReviewStatus;
	dueInDays: number | null;
	last: {
		correct: number;
		total: number;
		daysAgo: number;
		topicsToReview: string[];
	} | null;
};

export type ReviewOverview = {
	items: ReviewItem[];
	doneToday: number;
};

/** Limite de quizzes sugeridos por dia: lista longa pesa mais do que ajuda. */
export const MAX_QUIZZES_PER_DAY = 3;

function daysAgoLabel(days: number): string {
	if (days <= 0) return "hoje";
	return days === 1 ? "ontem" : `há ${days} dias`;
}

/** Por que esta aula foi sugerida, em uma linha. */
export function reviewReason(item: ReviewItem): string {
	if (!item.last) return "Primeiro quiz desta aula";
	const { topicsToReview, correct, total, daysAgo } = item.last;
	if (topicsToReview.length > 0) {
		return `Vale rever: ${topicsToReview.join(" e ")}`;
	}
	return `Você acertou ${correct} de ${total} ${daysAgoLabel(daysAgo)}`;
}

export function returnLabel(dueInDays: number | null): string {
	const days = Math.max(1, dueInDays ?? 1);
	return days === 1 ? "Volta amanhã" : `Volta em ${days} dias`;
}

/** As sugestões do dia: no máximo `limit`, descontando o que já foi feito hoje. */
export function planForToday(overview: ReviewOverview, limit: number) {
	const pending = overview.items.filter((item) => item.status !== "scheduled");
	const plan = pending.slice(0, Math.max(0, limit - overview.doneToday));
	return { pending, plan };
}
