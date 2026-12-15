import {
	GoogleSignin,
	isErrorWithCode,
	statusCodes,
} from "@react-native-google-signin/google-signin";
import { type Href, router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { atom } from "jotai";
import {
	type AuthenticatedUser,
	SESSION_STORAGE_KEY,
	saveSessionUser,
} from "@/lib/saved-session";
import { syncClassroomAtomAction } from "@/state/classroom";
import { claimDevicePreferencesAtomAction } from "@/state/device-preferences";
import { GOOGLE_SCOPES } from "@/state/googleScopes";
import { trpc } from "@/utils/trpc";

const GOOGLE_CONFIG = {
	webClientId: process.env.EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID,
	offlineAccess: true,
	hostedDomain: "ucsal.edu.br",
	scopes: GOOGLE_SCOPES.map((scope) => scope.url),
};

// Only configure Google Signin if the Client ID is provided
if (process.env.EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID) {
	GoogleSignin.configure(GOOGLE_CONFIG);
} else {
	console.warn(
		"⚠️ EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID is not set! Google Auth will fail.",
	);
}

export type AuthStatus = "idle" | "authenticating" | "error";

export const statusAtom = atom<AuthStatus>("idle");
export const errorAtom = atom<string | null>(null);
export const currentUserAtom = atom<AuthenticatedUser | null>(null);

/** Abre a conta Google e troca o código por uma sessão no nosso servidor. */
async function loginWithGoogle() {
	const response = await GoogleSignin.signIn();
	const serverAuthCode =
		response.data?.serverAuthCode ?? response.data?.idToken;

	if (!serverAuthCode) {
		throw new Error("No server auth code returned");
	}

	return trpc.auth.loginWithGoogle.mutate({
		serverAuthCode,
		idToken: response.data?.idToken ?? undefined,
	});
}

/**
 * O Google só manda a permissão de longo prazo do Classroom no primeiro consentimento.
 * Se o servidor não a tem mais (ex.: a chave de criptografia mudou), pede o consentimento
 * de novo. Se o aluno desistir, devolve `null` e ele entra assim mesmo, sem sincronizar.
 */
async function relinkClassroom() {
	try {
		GoogleSignin.configure({
			...GOOGLE_CONFIG,
			forceCodeForRefreshToken: true,
		});
		return await loginWithGoogle();
	} catch {
		return null;
	} finally {
		GoogleSignin.configure(GOOGLE_CONFIG);
	}
}

export const authenticateAtomAction = atom(null, async (_, set) => {
	set(statusAtom, "authenticating");
	set(errorAtom, null);

	if (!process.env.EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID) {
		set(statusAtom, "error");
		set(errorAtom, "Configuração do Google ausente (Missing Client ID).");
		return;
	}

	try {
		await GoogleSignin.hasPlayServices();
		let result = await loginWithGoogle();
		await SecureStore.setItemAsync(SESSION_STORAGE_KEY, result.sessionId);

		if (result.classroomLinked === false) {
			const relinked = await relinkClassroom();
			if (relinked) {
				// Encerra a primeira sessão antes de guardar a nova.
				await trpc.auth.logout.mutate();
				result = relinked;
				await SecureStore.setItemAsync(SESSION_STORAGE_KEY, result.sessionId);
			}
		}
		if (result.user) {
			await set(claimDevicePreferencesAtomAction, result.user.email);
			const user = {
				name: result.user.name,
				email: result.user.email,
				avatarUrl: result.user.avatarUrl,
			};
			await saveSessionUser(user);
			set(currentUserAtom, user);
		}
		// Não espera o Classroom: com muitas turmas a busca demora, e as abas mostram o andamento.
		void set(syncClassroomAtomAction);
		set(statusAtom, "idle");
		router.replace("/(tabs)/hoje" as Href);
	} catch (err: any) {
		console.error("Google Signin Error:", err, "Code:", err?.code);
		set(statusAtom, "error");
		if (isErrorWithCode(err)) {
			if (err.code === statusCodes.SIGN_IN_CANCELLED) {
				set(errorAtom, "Login cancelado.");
			} else {
				set(errorAtom, "Erro no login do Google.");
			}
		} else {
			set(
				errorAtom,
				err.message || "Não foi possível entrar. Tente novamente.",
			);
		}
	}
});
