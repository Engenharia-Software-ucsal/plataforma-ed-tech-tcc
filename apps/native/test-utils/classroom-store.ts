import { createStore } from "jotai";
import {
	classDetailsMapAtom,
	classroomNotificationsAtom,
	classSessionsAtom,
} from "@/state/classroom";
import {
	SAMPLE_DETAILS,
	SAMPLE_NOTIFICATIONS,
	SAMPLE_SESSIONS,
} from "@/test-utils/classroom-fixtures";

/** Estado de um aluno que já sincronizou, para testes. */
export function createSyncedStore() {
	const store = createStore();
	store.set(classSessionsAtom, SAMPLE_SESSIONS);
	store.set(classDetailsMapAtom, { [SAMPLE_DETAILS.id]: SAMPLE_DETAILS });
	store.set(classroomNotificationsAtom, SAMPLE_NOTIFICATIONS);
	return store;
}
