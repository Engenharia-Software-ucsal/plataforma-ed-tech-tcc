const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Tempo decorrido em texto curto: "agora", "12 min", "3h", "2d". */
export function formatTimeAgo(date: Date, now: Date = new Date()): string {
	const elapsed = now.getTime() - date.getTime();
	if (elapsed < MINUTE) return "agora";
	if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} min`;
	if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;
	return `${Math.floor(elapsed / DAY)}d`;
}
