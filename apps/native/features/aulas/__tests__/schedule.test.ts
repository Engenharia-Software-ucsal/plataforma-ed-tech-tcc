import type { ClassSession } from "@/features/aulas/aulas.model";
import {
	findNextClass,
	isClockTime,
	weekdaysLabel,
} from "@/features/aulas/schedule";

const aula = (
	id: string,
	startTime: string,
	endTime: string,
	weekdays?: number[],
) => ({ id, startTime, endTime, weekdays }) as ClassSession;

// 15/12/2026 é uma terça-feira (2).
const at = (time: string) => new Date(`2026-12-15T${time}:00`);

describe("findNextClass", () => {
	const next = (time: string, ...sessions: ClassSession[]) => {
		const found = findNextClass(sessions, at(time));
		return found && [found.session.id, found.when];
	};

	it("sem dias informados não inventa uma próxima aula", () => {
		expect(next("07:00", aula("a", "08:00", "09:30"))).toBeNull();
		expect(next("07:00", aula("a", "manhã", "09:30", [2]))).toBeNull();
	});

	it("escolhe a que começa antes, não a de menor horário", () => {
		const sessions = [
			aula("cedo", "08:00", "09:30", [4]),
			aula("noite", "19:00", "20:40", [2]),
		];
		expect(next("10:00", ...sessions)).toEqual(["noite", "hoje"]);
		expect(next("21:00", ...sessions)).toEqual(["cedo", "quinta"]);
	});

	it("mostra a aula em andamento e, quando ela acaba, a seguinte", () => {
		const bd = aula("bd", "19:00", "20:40", [2, 3]);
		expect(next("19:30", bd)).toEqual(["bd", "agora"]);
		expect(next("20:40", bd)).toEqual(["bd", "amanhã"]);
	});

	it("aula só neste dia que já passou volta na semana que vem", () => {
		expect(next("22:00", aula("bd", "19:00", "20:40", [2]))).toEqual([
			"bd",
			"terça que vem",
		]);
	});
});

it("escreve os dias por extenso curto", () => {
	expect(weekdaysLabel()).toBe("");
	expect(weekdaysLabel([1])).toBe("Seg");
	expect(weekdaysLabel([1, 3, 5])).toBe("Seg, Qua e Sex");
});

it("reconhece horários válidos", () => {
	expect(["08:00", "8:00", "23:59"].every(isClockTime)).toBe(true);
	expect(["24:00", "19h", "19:60", ""].some(isClockTime)).toBe(false);
});
