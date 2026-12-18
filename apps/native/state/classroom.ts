import { atom } from "jotai";
import type { AulaDetalhesData } from "@/features/aula-detalhes/aulaDetalhes.model";
import type { ClassSession } from "@/features/aulas/aulas.model";
import type { Deadline } from "@/features/hoje/deadlines";
import type { NotificationItem } from "@/features/notificacoes/notificacoes.model";
import { TrpcClientError, type TrpcSyncedCourse, trpc } from "@/utils/trpc";

export type ClassroomSyncStatus = "idle" | "syncing" | "synced" | "error";

/** Por que a última atualização falhou. Só `offline` é problema de conexão. */
export type SyncFailure = "offline" | "session" | "server";

function failureOf(error: unknown): SyncFailure {
	// Sem código, a resposta nem chegou do servidor.
	if (!(error instanceof TrpcClientError) || !error.code) return "offline";
	return error.code === "UNAUTHORIZED" ? "session" : "server";
}

/** A hora, e não "agora": o texto fica na tela e envelheceria. */
const clock = (date: Date) =>
	[date.getHours(), date.getMinutes()]
		.map((value) => String(value).padStart(2, "0"))
		.join(":");

function mapRemoteCourseToDetails(course: TrpcSyncedCourse): AulaDetalhesData {
	return {
		id: course.id,
		subject: course.subject,
		professor: course.professor,
		schedule: `${course.startTime} - ${course.endTime}`,
		weekdays: course.weekdays ?? [],
		room: course.room,
		topics: course.topics ?? [],
		files: (course.materials ?? [])
			.filter((m) => m.materialType !== "announcement")
			.map((m) => ({
				id: m.id,
				name: m.title,
				googleMaterialId: m.googleMaterialId ?? undefined,
				fileUrl: m.fileUrl,
				materialType: m.materialType,
			})),
	};
}

export const classSessionsAtom = atom<ClassSession[]>([]);

export const selectedSemesterAtom = atom<string>("2026.2");

export const availableSemestersAtom = atom<string[]>((get) => {
	const sessions = get(classSessionsAtom);
	const unique = Array.from(
		new Set(sessions.map((s) => s.semester ?? "2026.2")),
	);
	return unique.sort((a, b) => b.localeCompare(a));
});

export const filteredClassSessionsAtom = atom<ClassSession[]>((get) => {
	const sessions = get(classSessionsAtom);
	const selectedSemester = get(selectedSemesterAtom);
	if (selectedSemester === "todos") {
		return sessions;
	}
	return sessions.filter((s) => (s.semester ?? "2026.2") === selectedSemester);
});

/** Só as aulas do semestre mais novo: as antigas não acontecem mais. */
export const currentClassSessionsAtom = atom<ClassSession[]>((get) => {
	const [latest] = get(availableSemestersAtom);
	return get(classSessionsAtom).filter(
		(session) => (session.semester ?? "2026.2") === latest,
	);
});

export const classDetailsMapAtom = atom<Record<string, AulaDetalhesData>>({});

export const classroomNotificationsAtom = atom<NotificationItem[]>([]);

/** Prazos futuros vindos da última sincronização. */
export const deadlinesAtom = atom<Deadline[]>([]);

export const syncStatusAtom = atom<ClassroomSyncStatus>("idle");

export const lastSyncedAtAtom = atom<string | null>(null);

/** Motivo da falha enquanto `syncStatusAtom` for "error". */
export const syncFailureAtom = atom<SyncFailure>("offline");

const showCoursesAtomAction = atom(
	null,
	(get, set, courses: TrpcSyncedCourse[]) => {
		set(
			classSessionsAtom,
			courses.map((c) => ({
				id: c.id,
				semester: c.semester ?? "2026.2",
				startTime: c.startTime,
				endTime: c.endTime,
				weekdays: c.weekdays ?? [],
				subject: c.subject,
				professor: c.professor,
				room: c.room,
			})),
		);
		set(
			classDetailsMapAtom,
			Object.fromEntries(
				courses.map((course) => [course.id, mapRemoteCourseToDetails(course)]),
			),
		);

		const selected = get(selectedSemesterAtom);
		const available = get(availableSemestersAtom);
		if (selected !== "todos" && !available.includes(selected)) {
			set(selectedSemesterAtom, available[0] ?? "2026.2");
		}
	},
);

/** Enche a tela com o que já está salvo enquanto o Classroom responde (ou se ele falhar). */
const loadSavedCoursesAtomAction = atom(null, async (get, set) => {
	if (get(classSessionsAtom).length > 0) return;
	try {
		const courses = await trpc.class.saved.query();
		if (courses.length > 0 && get(classSessionsAtom).length === 0) {
			set(showCoursesAtomAction, courses);
		}
	} catch {
		// A atualização ao lado já avisa se algo deu errado.
	}
});

export const syncClassroomAtomAction = atom(null, async (_get, set) => {
	set(syncStatusAtom, "syncing");
	// Antes da sincronização, e não junto: as duas disputariam a mesma conexão com o banco.
	await set(loadSavedCoursesAtomAction);
	try {
		const syncResult = await trpc.class.syncFromClassroom.mutate();

		set(deadlinesAtom, syncResult.deadlines ?? []);
		if (syncResult.courses) {
			set(showCoursesAtomAction, syncResult.courses);
		}

		const remoteNotifications = await trpc.class.notifications.query();
		if (remoteNotifications) {
			set(classroomNotificationsAtom, remoteNotifications);
		}

		set(lastSyncedAtAtom, `Atualizado às ${clock(new Date())}`);
		set(syncStatusAtom, "synced");
	} catch (error) {
		set(syncFailureAtom, failureOf(error));
		set(syncStatusAtom, "error");
	}
});

/** Sincroniza só se nada sincronizou ainda: o login já faz isso antes de abrir as abas. */
export const ensureClassroomSyncedAtomAction = atom(null, async (get, set) => {
	if (get(syncStatusAtom) === "idle") await set(syncClassroomAtomAction);
});

export const updateClassScheduleAtomAction = atom(
	null,
	async (
		get,
		set,
		input: {
			id: string;
			startTime: string;
			endTime: string;
			room: string;
			weekdays?: number[];
		},
	) => {
		const { id, startTime, endTime, room, weekdays } = input;

		// Primeiro o servidor: se falhar, a tela não mostra um horário que não foi salvo.
		await trpc.class.updateSchedule.mutate(input);

		const changes = {
			startTime,
			endTime,
			room,
			...(weekdays ? { weekdays } : {}),
		};
		set(
			classSessionsAtom,
			get(classSessionsAtom).map((session) =>
				session.id === id ? { ...session, ...changes } : session,
			),
		);

		const currentMap = get(classDetailsMapAtom);
		const details = currentMap[id];
		if (details) {
			set(classDetailsMapAtom, {
				...currentMap,
				[id]: {
					...details,
					schedule: `${startTime} - ${endTime}`,
					room,
					...(weekdays ? { weekdays } : {}),
				},
			});
		}
	},
);
