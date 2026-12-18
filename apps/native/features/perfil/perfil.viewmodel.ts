import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { useAtomValue, useSetAtom } from "jotai";
import { useCallback, useState } from "react";
import {
	DELETE_CONFIRMATION,
	isInstitutionalEmail,
	type UserProfile,
} from "@/features/perfil/perfil.model";
import { currentUserAtom } from "@/state/auth";
import {
	lastSyncedAtAtom,
	syncClassroomAtomAction,
	syncStatusAtom,
} from "@/state/classroom";
import { clearLocalSessionAtomAction } from "@/state/session";
import { trpc } from "@/utils/trpc";

export type PerfilViewModelDeps = {
	onSignOut?: () => void;
};

/** Folha aberta na tela: confirmar a saída ou controlar os dados. */
export type PerfilSheet = "signOut" | "data" | null;

function computeInitials(name: string): string {
	return name
		.split(" ")
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

export function usePerfilViewModel({ onSignOut }: PerfilViewModelDeps = {}) {
	const currentUser = useAtomValue(currentUserAtom);
	const syncStatus = useAtomValue(syncStatusAtom);
	const lastSyncedAt = useAtomValue(lastSyncedAtAtom);
	const syncClassroom = useSetAtom(syncClassroomAtomAction);
	const clearLocalSession = useSetAtom(clearLocalSessionAtomAction);

	const [sheet, setSheet] = useState<PerfilSheet>(null);
	const [busy, setBusy] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const profile: UserProfile | null = currentUser
		? {
				name: currentUser.name,
				email: currentUser.email,
				initials: computeInitials(currentUser.name) || "?",
			}
		: null;

	const openSheet = useCallback((next: Exclude<PerfilSheet, null>) => {
		setErrorMessage(null);
		setSheet(next);
	}, []);

	const closeSheet = useCallback(() => {
		if (busy) return;
		setErrorMessage(null);
		setSheet(null);
	}, [busy]);

	/** Termina o logout: apaga o que há no aparelho e volta ao login. */
	const finishLocally = useCallback(async () => {
		// Sem isto o Google reabriria direto na conta anterior no próximo login.
		await GoogleSignin.signOut().catch(() => {});
		await clearLocalSession();
		setSheet(null);
		onSignOut?.();
	}, [clearLocalSession, onSignOut]);

	const signOut = useCallback(async () => {
		setBusy(true);
		try {
			// Encerrar no servidor é só um reforço: sem rede, o aparelho é limpo do mesmo jeito.
			await trpc.auth.logout.mutate();
			await finishLocally();
		} finally {
			setBusy(false);
		}
	}, [finishLocally]);

	const deleteAccount = useCallback(
		async (confirmation: string) => {
			if (confirmation !== DELETE_CONFIRMATION) return;
			setBusy(true);
			setErrorMessage(null);
			try {
				await trpc.auth.deleteAccount.mutate({ confirmation });
			} catch {
				// Só limpa o aparelho se o servidor apagou de verdade.
				setErrorMessage(
					"Não foi possível excluir agora. Verifique a conexão e tente de novo.",
				);
				setBusy(false);
				return;
			}
			try {
				await finishLocally();
			} finally {
				setBusy(false);
			}
		},
		[finishLocally],
	);

	return {
		profile,
		isInstitutional: profile !== null && isInstitutionalEmail(profile.email),
		sheet,
		openSheet,
		closeSheet,
		busy,
		errorMessage,
		signOut,
		deleteAccount,
		syncStatus,
		lastSyncedAt,
		syncClassroom,
	} as const;
}
