import { OAuth2Client } from "google-auth-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchClassroomSnapshotWithToken } from "../src/services/classroom.service.js";
import {
	parseDueDate,
	upcomingDeadlines,
} from "../src/services/deadlines.service.js";

afterEach(() => vi.restoreAllMocks());

describe("prazos do Classroom", () => {
	it("junta data e hora em UTC, com os zeros que o Google omite", () => {
		const date = { year: 2026, month: 12, day: 19 };
		expect(parseDueDate(date, { hours: 2, minutes: 59 })).toBe(
			"2026-12-19T02:59:00.000Z",
		);
		expect(parseDueDate(date, {})).toBe("2026-12-19T00:00:00.000Z");
		expect(parseDueDate(undefined)).toBeUndefined();
	});

	it("lê prazo e entrega do aluno e devolve só o que ainda não venceu", async () => {
		const due = (day: number) => ({ dueDate: { year: 2026, month: 12, day } });
		const replies: Record<string, unknown> = {
			"/courses?courseStates=ACTIVE&courseStates=ARCHIVED": {
				courses: [{ id: "g1", name: "Banco de Dados" }],
			},
			"/courses/g1/courseWork": {
				courseWork: [
					{ id: "depois", title: "Depois", ...due(20) },
					{ id: "venceu", title: "Venceu", ...due(10) },
					{ id: "feita", title: "Feita", ...due(18) },
					{ id: "nova", title: "Nova", ...due(19) },
					{ id: "livre", title: "Sem prazo" },
				],
			},
			"/courses/g1/courseWork/-/studentSubmissions?userId=me": {
				studentSubmissions: [
					{ courseWorkId: "feita", state: "TURNED_IN" },
					{ courseWorkId: "nova", state: "CREATED" },
				],
			},
		};
		vi.spyOn(OAuth2Client.prototype, "request").mockImplementation((async (
			options: { url: string },
		) => ({
			data: replies[options.url.replace(/^.*\/v1/, "")] ?? {},
		})) as never);

		const [course] = await fetchClassroomSnapshotWithToken("token");
		if (!course) throw new Error("sem turma");
		const deadlines = upcomingDeadlines(
			[{ course, classSessionId: "aula" }],
			new Date("2026-12-15T13:00:00Z"),
		);
		expect(deadlines.map((d) => [d.title, d.submitted])).toEqual([
			["Feita", true],
			["Nova", false],
			["Depois", null],
		]);
		expect(deadlines[0]?.classSessionId).toBe("aula");
	});
});
