import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { lastQuizAttemptResultAtom } from "@/features/quiz/quiz.viewmodel";
import type { QuizResultTopic } from "@/features/quiz-resultado/quizResultado.model";
import {
	MAX_QUIZZES_PER_DAY,
	planForToday,
	returnLabel,
} from "@/features/revisar/revisar.model";
import {
	loadReviewAtomAction,
	reviewOverviewAtom,
	reviewStatusAtom,
} from "@/state/review";

function outcomeOf(topic: {
	correct: boolean;
	certainty?: string;
}): QuizResultTopic["outcome"] {
	if (!topic.correct) return "rever";
	return topic.certainty === "chute" ? "chute" : "sabia";
}

export function useQuizResultadoViewModel() {
	const result = useAtomValue(lastQuizAttemptResultAtom);
	const overview = useAtomValue(reviewOverviewAtom);
	const reviewReady = useAtomValue(reviewStatusAtom) === "ready";
	const loadReview = useSetAtom(loadReviewAtomAction);

	// O servidor acabou de receber a tentativa: só agora sabe quando a aula volta.
	useEffect(() => {
		void loadReview();
	}, [loadReview]);

	if (!result) return { result: null } as const;

	// Enquanto recarrega, os dados guardados são de antes deste quiz.
	const current = reviewReady ? overview : null;
	const own = current?.items.find(
		(item) => item.classSessionId === result.classSessionId,
	);

	return {
		result: {
			...result,
			topics: result.topics.map((topic) => ({
				questionId: topic.questionId,
				label: topic.label,
				outcome: outcomeOf(topic),
				source: topic.source,
			})),
		},
		subject: own?.subject,
		returns:
			own?.status === "scheduled" ? returnLabel(own.dueInDays) : undefined,
		/** Próximo quiz sugerido, se ainda couber no dia. É convite, não cobrança. */
		suggestion: current
			? planForToday(current, MAX_QUIZZES_PER_DAY).plan[0]
			: undefined,
	} as const;
}
