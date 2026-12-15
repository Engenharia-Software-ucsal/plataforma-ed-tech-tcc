import * as SecureStore from "expo-secure-store";

export const SESSION_STORAGE_KEY = "session_id";
const USER_STORAGE_KEY = "session_user";

export type AuthenticatedUser = {
	name: string;
	email: string;
	avatarUrl?: string | null;
};

/** Guarda quem entrou: ao reabrir, o app mostra a conta sem esperar o servidor. */
export async function saveSessionUser(user: AuthenticatedUser) {
	try {
		await SecureStore.setItemAsync(USER_STORAGE_KEY, JSON.stringify(user));
	} catch {
		// Sem isto o app só pede o login de novo na próxima abertura.
	}
}

/** O aluno que já tinha entrado neste aparelho, ou `null` se é preciso fazer login. */
export function readSavedUser(): AuthenticatedUser | null {
	try {
		if (!SecureStore.getItem(SESSION_STORAGE_KEY)) return null;
		const user = JSON.parse(SecureStore.getItem(USER_STORAGE_KEY) ?? "null");
		return user?.name && user?.email ? user : null;
	} catch {
		return null;
	}
}

export async function deleteSavedSession() {
	await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
	await SecureStore.deleteItemAsync(USER_STORAGE_KEY);
}
