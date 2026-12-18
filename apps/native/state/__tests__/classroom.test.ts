import { createStore } from "jotai";
import {
	availableSemestersAtom,
	classDetailsMapAtom,
	classroomNotificationsAtom,
	classSessionsAtom,
	filteredClassSessionsAtom,
	lastSyncedAtAtom,
	selectedSemesterAtom,
	syncClassroomAtomAction,
	syncFailureAtom,
	syncStatusAtom,
	updateClassScheduleAtomAction,
} from "@/state/classroom";
import { createSyncedStore } from "@/test-utils/classroom-store";
import { TrpcClientError, trpc } from "@/utils/trpc";

describe("Classroom Jotai State", () => {
	beforeEach(() => {
		jest.restoreAllMocks();
	});

	it("começa vazio, sem dados de exemplo", () => {
		const store = createStore();
		expect(store.get(classSessionsAtom)).toEqual([]);
		expect(store.get(classDetailsMapAtom)).toEqual({});
		expect(store.get(classroomNotificationsAtom)).toEqual([]);
		expect(store.get(lastSyncedAtAtom)).toBeNull();
	});

	it("marca erro e mantém as aulas quando a sincronização falha", async () => {
		const store = createSyncedStore();
		jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockRejectedValueOnce(new TrpcClientError("Usuário não autenticado"));

		await store.set(syncClassroomAtomAction);

		expect(store.get(syncStatusAtom)).toBe("error");
		expect(store.get(lastSyncedAtAtom)).toBeNull();
		expect(store.get(classSessionsAtom)).toHaveLength(7);
	});

	it("mostra as aulas salvas quando o Classroom falha, sem culpar a conexão", async () => {
		const store = createStore();
		jest.spyOn(trpc.class.saved, "query").mockResolvedValueOnce([
			{
				id: "salva",
				semester: "2025.1",
				subject: "Big Data",
				professor: "Docente",
				startTime: "19:00",
				endTime: "20:40",
				room: "Lab 1",
			},
		]);
		jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockRejectedValueOnce(
				new TrpcClientError("falhou", "INTERNAL_SERVER_ERROR"),
			);

		await store.set(syncClassroomAtomAction);

		expect(store.get(syncFailureAtom)).toBe("server");
		expect(store.get(filteredClassSessionsAtom).map((s) => s.subject)).toEqual([
			"Big Data",
		]);
		expect(store.get(classDetailsMapAtom).salva?.subject).toBe("Big Data");
	});

	it("mostra a lista salva antes de pedir a sincronização, e depois a nova", async () => {
		const store = createStore();
		const course = (id: string) => ({
			id,
			subject: id,
			professor: "Docente",
			startTime: "19:00",
			endTime: "20:40",
			room: "Lab 1",
		});
		let arrive: (courses: ReturnType<typeof course>[]) => void = () => {};
		jest.spyOn(trpc.class.saved, "query").mockReturnValueOnce(
			new Promise((resolve) => {
				arrive = resolve;
			}),
		);
		const shown = () => store.get(classSessionsAtom).map((s) => s.id);
		let shownWhenSyncing: string[] = [];
		const sync = jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockImplementationOnce(async () => {
				shownWhenSyncing = shown();
				return {
					syncedCourses: 1,
					syncedMaterials: 0,
					usedFallbackSeed: false,
					syncedAt: "2026-12-16T12:00:00.000Z",
					courses: [course("nova")],
				};
			});
		sync.mockClear();

		const done = store.set(syncClassroomAtomAction);
		expect(sync).not.toHaveBeenCalled();
		arrive([course("antiga")]);
		await done;

		expect(shownWhenSyncing).toEqual(["antiga"]);
		expect(store.get(classSessionsAtom).map((s) => s.id)).toEqual(["nova"]);
	});

	it("filters sessions by semester", () => {
		const store = createSyncedStore();
		const sessions = store.get(classSessionsAtom);

		expect(sessions).toHaveLength(7);
		expect(sessions.filter((s) => s.semester === "2026.2")).toHaveLength(5);
		expect(sessions.filter((s) => s.semester === "2026.1")).toHaveLength(2);
		expect(sessions[0].subject).toBe("Engenharia de Software");

		expect(store.get(availableSemestersAtom)).toEqual(["2026.2", "2026.1"]);
		expect(store.get(selectedSemesterAtom)).toBe("2026.2");
		expect(store.get(filteredClassSessionsAtom)).toHaveLength(5);

		store.set(selectedSemesterAtom, "2026.1");
		expect(store.get(filteredClassSessionsAtom)).toHaveLength(2);
		expect(store.get(filteredClassSessionsAtom)[0].subject).toBe(
			"Estrutura de Dados",
		);

		store.set(selectedSemesterAtom, "todos");
		expect(store.get(filteredClassSessionsAtom)).toHaveLength(7);
	});

	it("syncs with Classroom via syncClassroomAtomAction and updates syncStatus and lastSyncedAt", async () => {
		const store = createStore();
		const syncSpy = jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockResolvedValueOnce({
				syncedCourses: 1,
				syncedMaterials: 1,
				usedFallbackSeed: false,
				syncedAt: "2026-11-04T22:00:00.000Z",
				courses: [
					{
						id: "class-eng-sw",
						subject: "Engenharia de Software",
						professor: "Prof. Ana Silva",
						startTime: "08:00",
						endTime: "09:30",
						room: "Sala 302 · BL-A-302",
						topics: ["SOLID", "Clean Architecture"],
						materials: [
							{
								id: "mat-1",
								title: "Slides Clean Architecture.pdf",
								fileUrl: "https://classroom.google.com/c/1/m/1",
								materialType: "pdf",
							},
						],
					},
				],
			});

		await store.set(syncClassroomAtomAction);

		expect(syncSpy).toHaveBeenCalledTimes(1);
		expect(store.get(syncStatusAtom)).toBe("synced");
		expect(store.get(lastSyncedAtAtom)).toMatch(/^Atualizado às \d{2}:\d{2}$/);
		const details = store.get(classDetailsMapAtom)["class-eng-sw"];
		expect(details.topics).toEqual(["SOLID", "Clean Architecture"]);
		expect(details.files[0].name).toBe("Slides Clean Architecture.pdf");
	});

	it("updates schedule and room locally and calls trpc.class.updateSchedule.mutate", async () => {
		const store = createSyncedStore();
		const updateSpy = jest.spyOn(trpc.class.updateSchedule, "mutate");

		await store.set(updateClassScheduleAtomAction, {
			id: "aula-eng-soft-04",
			startTime: "18:30",
			endTime: "21:10",
			room: "Lab 305 · Bloco B",
		});

		expect(updateSpy).toHaveBeenCalledWith({
			id: "aula-eng-soft-04",
			startTime: "18:30",
			endTime: "21:10",
			room: "Lab 305 · Bloco B",
		});

		const updatedSession = store
			.get(classSessionsAtom)
			.find((s) => s.id === "aula-eng-soft-04");
		expect(updatedSession?.startTime).toBe("18:30");
		expect(updatedSession?.endTime).toBe("21:10");
		expect(updatedSession?.room).toBe("Lab 305 · Bloco B");

		const updatedDetails = store.get(classDetailsMapAtom)["aula-eng-soft-04"];
		expect(updatedDetails.schedule).toBe("18:30 - 21:10");
		expect(updatedDetails.room).toBe("Lab 305 · Bloco B");
	});

	it("se o servidor recusar o horário, nada muda na tela", async () => {
		const store = createSyncedStore();
		jest
			.spyOn(trpc.class.updateSchedule, "mutate")
			.mockRejectedValueOnce(new Error("offline"));
		const before = store.get(classSessionsAtom);

		await expect(
			store.set(updateClassScheduleAtomAction, {
				id: "aula-eng-soft-04",
				startTime: "18:30",
				endTime: "21:10",
				room: "X",
				weekdays: [1],
			}),
		).rejects.toThrow("offline");
		expect(store.get(classSessionsAtom)).toBe(before);
	});
});
