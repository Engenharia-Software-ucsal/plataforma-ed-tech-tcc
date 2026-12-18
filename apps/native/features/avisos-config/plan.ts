import type { ClassSession } from "@/features/aulas/aulas.model";
import { minutesOfDay } from "@/features/aulas/schedule";
import { type Deadline, dueLabel } from "@/features/hoje/deadlines";
import type { ReviewOverview } from "@/features/revisar/revisar.model";

export type NoticePreferences = {
	enabled: boolean;
	classes: boolean;
	review: boolean;
	deadlines: boolean;
	/** Hora cheia dos avisos de revisão e de entrega. Todas as opções são de dia. */
	reviewHour: number;
	/** Nada é agendado antes deste instante (ms). Zero = sem pausa. */
	pausedUntil: number;
};

export const DEFAULT_NOTICE_PREFERENCES: NoticePreferences = {
	enabled: false,
	classes: true,
	review: true,
	deadlines: true,
	reviewHour: 12,
	pausedUntil: 0,
};

export const REVIEW_HOURS = [12, 16, 19];
export const CLASS_LEAD_MINUTES = 30;
/** O celular só conhece o que o app agendou na última vez em que foi aberto. */
const HORIZON_DAYS = 14;
/** O iOS guarda no máximo 64 avisos por app. */
const MAX_NOTICES = 60;

export type PlannedNotice = { date: Date; title: string; body: string };

function at(now: Date, daysAhead: number, minutes: number): Date {
	return new Date(
		now.getFullYear(),
		now.getMonth(),
		now.getDate() + daysAhead,
		0,
		minutes,
	);
}

/**
 * Um único aviso de revisão, no primeiro dia em que houver o que rever. Depois dele o app
 * só volta a avisar se for aberto: quem ignora não é cobrado todo dia.
 */
function reviewNotice(
	review: ReviewOverview,
	questions: number,
	hour: number,
	earliest: Date,
	now: Date,
): PlannedNotice | null {
	const candidates = review.items
		.map((item) => ({
			item,
			days: item.status === "scheduled" ? Math.max(1, item.dueInDays ?? 1) : 0,
		}))
		.sort((a, b) => a.days - b.days);

	let best: PlannedNotice | null = null;
	for (const { item, days } of candidates) {
		// Quem já fez um quiz hoje não precisa de lembrete hoje.
		let day = days === 0 && review.doneToday > 0 ? 1 : days;
		while (day < HORIZON_DAYS && at(now, day, hour * 60) <= earliest) day++;
		if (day >= HORIZON_DAYS) continue;
		const date = at(now, day, hour * 60);
		if (best && date >= best.date) continue;
		best = {
			date,
			title: `Que tal rever ${item.subject}?`,
			body: `São ${questions} perguntas. Se não der hoje, pode ficar para depois.`,
		};
	}
	return best;
}

/** Um aviso por atividade: na véspera ou, se ela apareceu em cima da hora, no próprio dia. */
function deadlineNotice(
	deadline: Deadline,
	subject: string | undefined,
	hour: number,
	earliest: Date,
): PlannedNotice | null {
	const due = new Date(deadline.dueAt);
	for (const daysBefore of [1, 0]) {
		const date = at(due, -daysBefore, hour * 60);
		if (date <= earliest || date >= due) continue;
		return {
			date,
			title: deadline.title,
			body: `${subject ? `${subject}. ` : ""}Entrega ${dueLabel(due, date)}. Se já entregou, pode ignorar.`,
		};
	}
	return null;
}

export function planNotices(input: {
	sessions: ClassSession[];
	review: ReviewOverview | null;
	/** Quantas perguntas o aluno escolheu ter por quiz. */
	questions: number;
	deadlines: Deadline[];
	preferences: NoticePreferences;
	now: Date;
}): PlannedNotice[] {
	const { sessions, review, questions, deadlines, preferences, now } = input;
	if (!preferences.enabled) return [];
	const earliest = new Date(Math.max(now.getTime(), preferences.pausedUntil));
	const planned: PlannedNotice[] = [];

	if (preferences.classes) {
		for (const session of sessions) {
			const start = minutesOfDay(session.startTime);
			if (start === null) continue;
			for (let day = 0; day < HORIZON_DAYS; day++) {
				const date = at(now, day, start - CLASS_LEAD_MINUTES);
				const weekday = at(now, day, start).getDay();
				if (!session.weekdays?.includes(weekday) || date <= earliest) continue;
				const room = /a definir/i.test(session.room) ? "" : `${session.room}. `;
				planned.push({
					date,
					title: `${session.subject} às ${session.startTime}`,
					body: `${room}Começa em ${CLASS_LEAD_MINUTES} minutos.`,
				});
			}
		}
	}

	if (preferences.review && review) {
		const notice = reviewNotice(
			review,
			questions,
			preferences.reviewHour,
			earliest,
			now,
		);
		if (notice) planned.push(notice);
	}

	if (preferences.deadlines) {
		for (const deadline of deadlines) {
			if (deadline.submitted) continue;
			const subject = sessions.find(
				({ id }) => id === deadline.classSessionId,
			)?.subject;
			const notice = deadlineNotice(
				deadline,
				subject,
				preferences.reviewHour,
				earliest,
			);
			if (notice) planned.push(notice);
		}
	}

	return planned
		.sort((a, b) => a.date.getTime() - b.date.getTime())
		.slice(0, MAX_NOTICES);
}
