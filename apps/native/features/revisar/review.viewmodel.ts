import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useAtomValue, useSetAtom } from "jotai";
import { useCallback } from "react";
import { planForToday } from "@/features/revisar/revisar.model";
import { syncStatusAtom } from "@/state/classroom";
import { quizLengthAtom } from "@/state/quiz-length";
import {
	loadReviewAtomAction,
	reviewOverviewAtom,
	reviewStatusAtom,
} from "@/state/review";

/** Dados de revisão usados por Hoje e Revisar. `limit` = quizzes sugeridos no dia. */
export function useReviewViewModel(limit: number) {
	const router = useRouter();
	const overview = useAtomValue(reviewOverviewAtom);
	const status = useAtomValue(reviewStatusAtom);
	const questions = useAtomValue(quizLengthAtom);
	const reload = useSetAtom(loadReviewAtomAction);
	const syncing = useAtomValue(syncStatusAtom) === "syncing";

	// Recarrega ao voltar de um quiz e quando o Classroom termina de sincronizar. Durante a
	// sincronização mostra o que o servidor já tem, sem esperar.
	useFocusEffect(
		// biome-ignore lint/correctness/useExhaustiveDependencies: `syncing` refaz a busca quando muda
		useCallback(() => {
			void reload();
		}, [reload, syncing]),
	);

	const startQuiz = (classSessionId: string) =>
		router.push(`/quiz?classSessionId=${classSessionId}` as Href);

	if (!overview) {
		return {
			view: status === "error" ? "error" : "loading",
			syncing,
			reload,
			startQuiz,
		} as const;
	}

	const { pending, plan } = planForToday(overview, limit);
	return {
		view: "ready",
		syncing,
		reload,
		startQuiz,
		pending,
		plan,
		scheduled: overview.items.filter((item) => item.status === "scheduled"),
		doneToday: overview.doneToday,
		questions,
	} as const;
}
