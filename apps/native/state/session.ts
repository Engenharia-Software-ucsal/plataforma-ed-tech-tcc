import { atom } from "jotai";
import {
	currentFolderIdAtom,
	notesSearchAtom,
	notesSelectedTagAtom,
} from "@/features/notas/notas.viewmodel";
import { removeExportFile } from "@/features/perfil/data-export";
import { lastQuizAttemptResultAtom } from "@/features/quiz/quiz.viewmodel";
import { deleteSavedSession, readSavedUser } from "@/lib/saved-session";
import { currentUserAtom, errorAtom, statusAtom } from "@/state/auth";
import {
	classDetailsMapAtom,
	classroomNotificationsAtom,
	classSessionsAtom,
	deadlinesAtom,
	lastSyncedAtAtom,
	selectedSemesterAtom,
	syncStatusAtom,
} from "@/state/classroom";
import { clearDevicePreferencesAtomAction } from "@/state/device-preferences";
import {
	notesTreeAtom,
	notesTreeErrorAtom,
	notesTreeStatusAtom,
} from "@/state/notes";
import { clearNoticesSeenAtomAction } from "@/state/notices";
import {
	energyAtom,
	reviewOverviewAtom,
	reviewStatusAtom,
} from "@/state/review";

/** Ao abrir o app, retoma a conta que já estava conectada neste aparelho. */
export const restoreSessionAtomAction = atom(null, (_get, set) => {
	const user = readSavedUser();
	if (user) set(currentUserAtom, user);
});

/**
 * Remove a chave guardada no cofre do aparelho e devolve os átomos do Jotai ao
 * estado inicial, para que nada do aluno fique na memória do app.
 */
const clearAccountAtomAction = atom(null, async (_get, set) => {
	await deleteSavedSession();

	set(currentUserAtom, null);
	set(statusAtom, "idle");
	set(errorAtom, null);

	set(classSessionsAtom, []);
	set(selectedSemesterAtom, "2026.2");
	set(classDetailsMapAtom, {});
	set(classroomNotificationsAtom, []);
	set(deadlinesAtom, []);
	set(syncStatusAtom, "idle");
	set(lastSyncedAtAtom, null);

	set(lastQuizAttemptResultAtom, null);
	set(reviewOverviewAtom, null);
	set(reviewStatusAtom, "idle");
	set(energyAtom, null);

	await removeExportFile();

	set(notesTreeAtom, { folders: [], notes: [] });
	set(notesTreeStatusAtom, "idle");
	set(notesTreeErrorAtom, null);
	set(currentFolderIdAtom, null);
	set(notesSearchAtom, "");
	set(notesSelectedTagAtom, null);
});

/** Expurgo completo, quando o aluno sai da conta ou a exclui. */
export const clearLocalSessionAtomAction = atom(null, async (_get, set) => {
	await set(clearAccountAtomAction);
	await set(clearNoticesSeenAtomAction);
	await set(clearDevicePreferencesAtomAction);
});

/**
 * A sessão venceu no servidor. As preferências ficam: quase sempre é a mesma pessoa
 * que entra de novo, e o login apaga tudo se for outra.
 */
export const expireSessionAtomAction = atom(null, async (_get, set) => {
	await set(clearAccountAtomAction);
	set(errorAtom, "Sua sessão terminou. Entre de novo.");
});
