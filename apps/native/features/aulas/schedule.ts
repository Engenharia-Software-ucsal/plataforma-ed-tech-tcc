import type { ClassSession } from "@/features/aulas/aulas.model";

/** Na ordem do `Date.getDay()`: 0 é domingo. */
export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAY_LONG = [
	"domingo",
	"segunda",
	"terça",
	"quarta",
	"quinta",
	"sexta",
	"sábado",
];

const DAY_MINUTES = 24 * 60;

/** "19:30" em minutos desde a meia-noite; nulo se não for um horário. */
export function minutesOfDay(time: string): number | null {
	const match = time.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export const isClockTime = (time: string) => minutesOfDay(time) !== null;

/** "Seg", "Seg e Qua", "Seg, Qua e Sex". Vazio se os dias não foram informados. */
export function weekdaysLabel(weekdays: number[] = []): string {
	const names = weekdays.map((day) => WEEKDAY_SHORT[day]);
	const last = names.pop();
	if (!last) return "";
	return names.length > 0 ? `${names.join(", ")} e ${last}` : last;
}

/** O que o servidor grava quando o Classroom não informa horário nem sala. */
const UNKNOWN_START = "08:00";
const UNKNOWN_END = "09:30";

/**
 * "Seg e Qua, 19:00 às 20:40". Nulo quando não há dias e o horário é só o padrão do servidor:
 * mostrá-lo faria o aluno confiar em um horário que ninguém informou.
 */
export function scheduleLabel({
	startTime,
	endTime,
	weekdays,
}: {
	startTime: string;
	endTime: string;
	weekdays?: number[];
}): string | null {
	const days = weekdaysLabel(weekdays);
	if (!days && startTime === UNKNOWN_START && endTime === UNKNOWN_END)
		return null;
	return [days, `${startTime} às ${endTime}`].filter(Boolean).join(", ");
}

/** Nulo quando o Classroom não informou a sala. */
export const roomLabel = (room: string) =>
	room.startsWith("Sala a definir") ? null : room;

function whenLabel(daysAhead: number, weekday: number): string {
	if (daysAhead === 0) return "hoje";
	if (daysAhead === 1) return "amanhã";
	const name = WEEKDAY_LONG[weekday] ?? "";
	return daysAhead === 7 ? `${name} que vem` : name;
}

/** A aula em andamento ou a que começa antes. Sem dias informados não há como saber. */
export function findNextClass(
	sessions: ClassSession[],
	now: Date,
): { session: ClassSession; when: string } | null {
	const nowMinutes = now.getHours() * 60 + now.getMinutes();
	let best: { session: ClassSession; when: string; wait: number } | null = null;

	for (const session of sessions) {
		const start = minutesOfDay(session.startTime);
		const end = minutesOfDay(session.endTime);
		if (start === null || end === null) continue;

		for (const weekday of session.weekdays ?? []) {
			let daysAhead = (weekday - now.getDay() + 7) % 7;
			const ongoing =
				daysAhead === 0 && start <= nowMinutes && nowMinutes < end;
			// Já passou hoje: a próxima é na semana que vem.
			if (daysAhead === 0 && !ongoing && start <= nowMinutes) daysAhead = 7;

			const wait = ongoing ? 0 : daysAhead * DAY_MINUTES + start - nowMinutes;
			if (!best || wait < best.wait) {
				best = {
					session,
					wait,
					when: ongoing ? "agora" : whenLabel(daysAhead, weekday),
				};
			}
		}
	}
	return best && { session: best.session, when: best.when };
}
