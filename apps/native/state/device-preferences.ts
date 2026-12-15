import * as SecureStore from "expo-secure-store";
import { atom } from "jotai";
import { replaceScheduledNotices } from "@/features/avisos-config/scheduler";
import { guidesAtom } from "@/state/guides";
import { learningPreferencesAtom } from "@/state/learning";
import { noticePreferencesAtom } from "@/state/notice-preferences";
import { quizLengthPreferenceAtom } from "@/state/quiz-length";
import { rankingViewAtom } from "@/state/ranking";

const OWNER_KEY = "preferences_owner";

/** Apaga do aparelho as preferências do aluno e os avisos que ele agendou. */
export const clearDevicePreferencesAtomAction = atom(
	null,
	async (_get, set) => {
		set(learningPreferencesAtom, null);
		set(guidesAtom, null);
		set(quizLengthPreferenceAtom, null);
		set(rankingViewAtom, null);
		set(noticePreferencesAtom, null);
		// Tem fila e trata os próprios erros; carregar a biblioteca não pode segurar o login.
		void replaceScheduledNotices([]);
		try {
			await SecureStore.deleteItemAsync(OWNER_KEY);
		} catch {
			// Sem cofre não há dono salvo para apagar.
		}
	},
);

/**
 * Chamada ao entrar. Se outra pessoa usava este aparelho sem ter saído da conta, as
 * preferências dela (que podem indicar condição de saúde) não passam para quem entrou.
 */
export const claimDevicePreferencesAtomAction = atom(
	null,
	async (_get, set, user: string) => {
		let owner: string | null = null;
		try {
			owner = await SecureStore.getItemAsync(OWNER_KEY);
		} catch {
			// Na dúvida, trata como outra pessoa.
		}
		if (owner === user) return;
		await set(clearDevicePreferencesAtomAction);
		try {
			await SecureStore.setItemAsync(OWNER_KEY, user);
		} catch {
			// Sem dono salvo, as preferências voltam ao padrão no próximo login.
		}
	},
);
