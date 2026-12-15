import { useAtomValue, useSetAtom } from "jotai";
import { findNextClass } from "@/features/aulas/schedule";
import { weekDeadlines } from "@/features/hoje/deadlines";
import {
	availableSemestersAtom,
	deadlinesAtom,
	filteredClassSessionsAtom,
	selectedSemesterAtom,
	syncStatusAtom,
} from "@/state/classroom";

export function useAulasViewModel() {
	const sessions = useAtomValue(filteredClassSessionsAtom);
	const semesters = useAtomValue(availableSemestersAtom);
	const selectedSemester = useAtomValue(selectedSemesterAtom);
	const setSelectedSemester = useSetAtom(selectedSemesterAtom);
	const syncStatus = useAtomValue(syncStatusAtom);
	const deadlines = useAtomValue(deadlinesAtom);
	const now = new Date();
	const currentSessions = sessions.filter(
		(session) => (session.semester ?? semesters[0]) === semesters[0],
	);

	/** Só entre as aulas do semestre mais novo: as antigas não acontecem mais. */
	const next = findNextClass(currentSessions, now);
	const due = weekDeadlines(deadlines, now);

	return {
		next,
		others: sessions.filter((session) => session.id !== next?.session.id),
		dueCount: (classId: string) =>
			due.filter((deadline) => deadline.classSessionId === classId).length,
		missingWeekdays:
			currentSessions.length > 0 &&
			currentSessions.every((session) => !session.weekdays?.length),
		semesters,
		selectedSemester,
		setSelectedSemester,
		syncStatus,
	} as const;
}
