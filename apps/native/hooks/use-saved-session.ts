import { type Href, router } from "expo-router";
import { useStore } from "jotai";
import { useEffect, useState } from "react";
import {
	expireSessionAtomAction,
	restoreSessionAtomAction,
} from "@/state/session";
import { onSessionExpired } from "@/utils/trpc";

/** Mantém o aluno conectado ao reabrir o app e volta ao login quando a sessão acaba. */
export function useSavedSession() {
	const store = useStore();

	// Antes da primeira tela: a rota inicial depende de haver alguém conectado.
	useState(() => store.set(restoreSessionAtomAction));

	useEffect(
		() =>
			onSessionExpired(async () => {
				await store.set(expireSessionAtomAction);
				if (router.canDismiss()) router.dismissAll();
				router.replace("/login" as Href);
			}),
		[store],
	);
}
