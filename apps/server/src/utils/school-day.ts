const DAY_MS = 86_400_000;
/** O "dia" do aluno é o de Salvador (UTC-3, sem horário de verão), não o do servidor. */
const UTC_OFFSET_MS = -3 * 3_600_000;

/** Número do dia em Salvador, contado a partir de 01/01/1970. */
export function dayNumber(date: Date): number {
	return Math.floor((date.getTime() + UTC_OFFSET_MS) / DAY_MS);
}

/** Meia-noite de Salvador no dia informado. */
export function startOfDay(day: number): Date {
	return new Date(day * DAY_MS - UTC_OFFSET_MS);
}
