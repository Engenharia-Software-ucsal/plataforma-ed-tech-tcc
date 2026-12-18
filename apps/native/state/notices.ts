import * as SecureStore from "expo-secure-store";
import { atom } from "jotai";
import type { NotificationItem } from "@/features/notificacoes/notificacoes.model";
import { classroomNotificationsAtom } from "@/state/classroom";

const STORAGE_KEY = "notices_seen_at";

function readSeenAt(): number {
	try {
		return Number(SecureStore.getItem(STORAGE_KEY)) || 0;
	} catch {
		// Sem armazenamento, os avisos só voltam a aparecer como novos.
		return 0;
	}
}

/** Data do aviso mais novo que o aluno já viu neste aparelho. */
const seenAtAtom = atom<number>(readSeenAt());

const timeOf = (notice: NotificationItem) =>
	notice.createdAt ? Date.parse(notice.createdAt) : Number.POSITIVE_INFINITY;

/** Os avisos do Classroom, com `read` calculado a partir do que já foi visto. */
export const noticesAtom = atom((get) => {
	const seenAt = get(seenAtAtom);
	return get(classroomNotificationsAtom).map((notice) => ({
		...notice,
		read: notice.read || timeOf(notice) <= seenAt,
	}));
});

export const unreadNoticesCountAtom = atom(
	(get) => get(noticesAtom).filter((notice) => !notice.read).length,
);

/** Usa a data do próprio aviso, para não depender do relógio do celular. */
export const markNoticesSeenAtomAction = atom(null, (get, set) => {
	const newest = Math.max(
		get(seenAtAtom),
		...get(classroomNotificationsAtom)
			.map(timeOf)
			.filter((time) => Number.isFinite(time)),
	);
	if (newest === get(seenAtAtom)) return;
	set(seenAtAtom, newest);
	SecureStore.setItemAsync(STORAGE_KEY, String(newest)).catch(() => {});
});

export const clearNoticesSeenAtomAction = atom(null, async (_get, set) => {
	set(seenAtAtom, 0);
	await SecureStore.deleteItemAsync(STORAGE_KEY).catch(() => {});
});
