import type { ClassSession } from "@/features/aulas/aulas.model";
import {
	DEFAULT_NOTICE_PREFERENCES,
	type NoticePreferences,
	planNotices,
} from "@/features/avisos-config/plan";
import type { Deadline } from "@/features/hoje/deadlines";
import type { ReviewItem } from "@/features/revisar/revisar.model";
import { SAMPLE_SESSIONS } from "@/test-utils/classroom-fixtures";
import { dueItem, scheduledItem } from "@/test-utils/review-fixtures";

// Terça-feira, 15/12/2026, 10:00.
const NOW = new Date(2026, 11, 15, 10, 0);

function plan({
	weekdays,
	items,
	due = [],
	doneToday = 0,
	now = NOW,
	...preferences
}: {
	weekdays?: number[];
	items?: ReviewItem[];
	due?: Deadline[];
	doneToday?: number;
	now?: Date;
} & Partial<NoticePreferences>) {
	const session: ClassSession = {
		...SAMPLE_SESSIONS[0],
		startTime: "19:00",
		weekdays,
	};
	return planNotices({
		sessions: weekdays ? [session] : [],
		review: items ? { items, doneToday } : null,
		questions: 5,
		deadlines: due,
		preferences: {
			...DEFAULT_NOTICE_PREFERENCES,
			enabled: true,
			...preferences,
		},
		now,
	});
}

const dates = (planned: { date: Date }[]) =>
	planned.map(
		({ date }) => `${date.getDate()} ${date.getHours()}:${date.getMinutes()}`,
	);

describe("planNotices", () => {
	it("não agenda nada enquanto os avisos estão desligados", () => {
		expect(plan({ enabled: false, weekdays: [2], items: [dueItem] })).toEqual(
			[],
		);
	});

	it("avisa da aula 30 minutos antes, só nos dias dela, por duas semanas", () => {
		const planned = plan({ weekdays: [2, 4] });
		expect(dates(planned)).toEqual([
			"15 18:30",
			"17 18:30",
			"22 18:30",
			"24 18:30",
		]);
		expect(planned[0].title).toBe("Engenharia de Software às 19:00");
		expect(planned[0].body).toContain("Sala 302");
	});

	it("não inventa dia para aula sem dias da semana", () => {
		expect(plan({ weekdays: [] })).toEqual([]);
	});

	it("não avisa de aula que começa em menos de 30 minutos", () => {
		expect(
			dates(plan({ weekdays: [2], now: new Date(2026, 11, 15, 18, 45) })),
		).toEqual(["22 18:30"]);
	});

	it("manda um único aviso de revisão, mesmo com várias pendentes", () => {
		const planned = plan({
			items: [dueItem, { ...dueItem, subject: "Redes" }],
		});
		expect(dates(planned)).toEqual(["15 12:0"]);
		expect(planned[0].title).toContain("Banco de Dados");
	});

	it("quem já fez um quiz hoje só é lembrado amanhã", () => {
		expect(dates(plan({ items: [dueItem], doneToday: 1 }))).toEqual([
			"16 12:0",
		]);
	});

	it("revisão marcada para depois espera o dia dela, na hora escolhida", () => {
		expect(dates(plan({ items: [scheduledItem], reviewHour: 19 }))).toEqual([
			"18 19:0",
		]);
	});

	it("passada a hora de hoje, o aviso vai para amanhã", () => {
		expect(
			dates(plan({ items: [dueItem], now: new Date(2026, 11, 15, 13, 0) })),
		).toEqual(["16 12:0"]);
	});

	const deadline = (
		dueAt: Date,
		submitted: boolean | null = null,
	): Deadline => ({
		id: "cw1",
		classSessionId: SAMPLE_SESSIONS[0].id,
		title: "Lista 3",
		url: "https://classroom.google.com/c/1/a/1",
		dueAt: dueAt.toISOString(),
		submitted,
	});

	it("avisa da entrega na véspera, uma vez", () => {
		const planned = plan({ due: [deadline(new Date(2026, 11, 18, 23, 59))] });
		expect(dates(planned)).toEqual(["17 12:0"]);
		expect(planned[0].body).toContain("amanhã, 23:59");
	});

	it("atividade que apareceu em cima da hora avisa no próprio dia", () => {
		expect(
			dates(plan({ due: [deadline(new Date(2026, 11, 15, 23, 59))] })),
		).toEqual(["15 12:0"]);
		expect(plan({ due: [deadline(new Date(2026, 11, 15, 11, 0))] })).toEqual(
			[],
		);
	});

	it("não cobra o que já foi entregue, nem com o aviso desligado", () => {
		const due = new Date(2026, 11, 18, 23, 59);
		expect(plan({ due: [deadline(due, true)] })).toEqual([]);
		expect(plan({ due: [deadline(due)], deadlines: false })).toEqual([]);
	});

	it("a pausa segura tudo até a hora marcada", () => {
		const pausedUntil = new Date(2026, 11, 16).getTime();
		expect(
			dates(plan({ weekdays: [2, 4], items: [dueItem], pausedUntil })),
		).toEqual(["16 12:0", "17 18:30", "22 18:30", "24 18:30"]);
	});
});
