import { WEEKDAY_SHORT } from "@/features/aulas/schedule";

/** Prazo de uma atividade do Classroom, calculado pelo servidor para este aluno. */
export type Deadline = {
	id: string;
	classSessionId: string;
	title: string;
	url: string;
	dueAt: string;
	/** Nulo quando o Classroom não informou se já foi entregue. */
	submitted: boolean | null;
};

const DAYS_AHEAD = 7;
const MAX_SHOWN = 3;

const pad = (value: number) => String(value).padStart(2, "0");

/** "hoje, 18:00", "amanhã, 23:59" ou "Sex, 18/12, 23:59", no fuso do celular. */
export function dueLabel(due: Date, now: Date): string {
	const day = (date: Date) =>
		new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
	const days = Math.round((day(due) - day(now)) / 86_400_000);
	const when =
		days === 0
			? "hoje"
			: days === 1
				? "amanhã"
				: `${WEEKDAY_SHORT[due.getDay()]}, ${pad(due.getDate())}/${pad(due.getMonth() + 1)}`;
	return `${when}, ${pad(due.getHours())}:${pad(due.getMinutes())}`;
}

/** O que falta entregar nos próximos sete dias. */
export function weekDeadlines(deadlines: Deadline[], now: Date): Deadline[] {
	const limit = now.getTime() + DAYS_AHEAD * 86_400_000;
	return deadlines.filter(({ dueAt, submitted }) => {
		const due = Date.parse(dueAt);
		return !submitted && due > now.getTime() && due <= limit;
	});
}

/** As próximas entregas, poucas de propósito: a lista inteira fica em cada aula. */
export function nextDeadlines(deadlines: Deadline[], now: Date): Deadline[] {
	return weekDeadlines(deadlines, now).slice(0, MAX_SHOWN);
}
