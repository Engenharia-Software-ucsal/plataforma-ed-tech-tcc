import { useAtomValue } from "jotai";
import { useEffect, useRef } from "react";
import { planNotices } from "@/features/avisos-config/plan";
import { replaceScheduledNotices } from "@/features/avisos-config/scheduler";
import {
	currentClassSessionsAtom,
	deadlinesAtom,
	syncStatusAtom,
} from "@/state/classroom";
import { noticePreferencesAtom } from "@/state/notice-preferences";
import { quizLengthAtom } from "@/state/quiz-length";
import { reviewOverviewAtom } from "@/state/review";

/** Mantém os avisos do celular em dia com as aulas, as revisões e as preferências. */
export function useNoticeScheduler() {
	const sessions = useAtomValue(currentClassSessionsAtom);
	const review = useAtomValue(reviewOverviewAtom);
	const questions = useAtomValue(quizLengthAtom);
	const deadlines = useAtomValue(deadlinesAtom);
	const synced = useAtomValue(syncStatusAtom) === "synced";
	const preferences = useAtomValue(noticePreferencesAtom);

	const appliedPreferences = useRef(preferences);

	useEffect(() => {
		const changed = appliedPreferences.current !== preferences;
		appliedPreferences.current = preferences;
		// Sem dados novos (ex.: sem internet), fica valendo o que já estava agendado, a não ser
		// que o aluno tenha mudado algo: "Pausar" precisa funcionar mesmo sem conexão.
		if (preferences.enabled && !changed && (!synced || !review)) return;
		void replaceScheduledNotices(
			planNotices({
				sessions,
				review,
				questions,
				deadlines,
				preferences,
				now: new Date(),
			}),
		);
	}, [sessions, review, questions, deadlines, synced, preferences]);
}
