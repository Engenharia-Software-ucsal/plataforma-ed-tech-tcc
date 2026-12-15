import { atom, useSetAtom, useStore } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { sourceTitles } from "@/features/quiz/quiz.model";
import { easiestFirst, reorderRemaining } from "@/features/quiz/quiz-path";
import { supportsAtom } from "@/state/learning";
import { quizLengthAtom } from "@/state/quiz-length";
import {
	type Certainty,
	type QuizAnswer,
	TrpcClientError,
	type TrpcQuiz,
	trpc,
} from "@/utils/trpc";

export type LastQuizAttemptResult = {
	quizId: string;
	classSessionId: string;
	score: number;
	correct: number;
	total: number;
	topics: Array<{
		questionId: string;
		label: string;
		correct: boolean;
		/** Ausente quando o aluno travou e pediu a resposta. */
		certainty?: Certainty;
		source?: string;
	}>;
};

/** Lido pela tela de resultado — ver quizResultado.viewmodel.ts. */
export const lastQuizAttemptResultAtom = atom<LastQuizAttemptResult | null>(
	null,
);

type QuizLoadState =
	| { status: "loading" }
	| { status: "error"; message: string }
	| { status: "ready"; quiz: TrpcQuiz };

/** Cada pergunta tem dois momentos: responder e, depois de conferir, ver o porquê. */
export type QuizPhase = "answer" | "feedback";

function messageOf(err: unknown, fallback: string): string {
	return err instanceof TrpcClientError || err instanceof Error
		? err.message
		: fallback;
}

export function useQuizViewModel(params: {
	classSessionId?: string;
	materialId?: string;
	quizId?: string;
}) {
	const [state, setState] = useState<QuizLoadState>({ status: "loading" });
	const [index, setIndex] = useState(0);
	const [phase, setPhase] = useState<QuizPhase>("answer");
	const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
	const [certainty, setCertainty] = useState<Certainty | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState<string | null>(null);
	const store = useStore();
	const setLastResult = useSetAtom(lastQuizAttemptResultAtom);

	const answersRef = useRef<Map<string, QuizAnswer>>(new Map());
	const startedAtRef = useRef(Date.now());

	const { classSessionId, materialId, quizId } = params;

	const openQuestion = useCallback((next: number) => {
		setIndex(next);
		setPhase("answer");
		setSelectedOptionId(null);
		setCertainty(null);
	}, []);

	useEffect(() => {
		let active = true;

		async function load() {
			setState({ status: "loading" });
			openQuestion(0);
			setSubmitError(null);
			answersRef.current = new Map();

			try {
				let resolvedQuizId = quizId;
				if (!resolvedQuizId) {
					if (!classSessionId) {
						throw new Error("Nenhuma aula informada para gerar o quiz.");
					}
					const generated = await trpc.quiz.requestGeneration.mutate({
						classSessionId,
						materialId,
						// Lido só na hora de gerar: mudar a escolha não troca um quiz já aberto.
						questionCount: store.get(quizLengthAtom),
					});
					resolvedQuizId = generated.quizId;
				}

				const quiz = await trpc.quiz.getById.query({ quizId: resolvedQuizId });
				if (!active) return;
				startedAtRef.current = Date.now();
				setState({
					status: "ready",
					quiz: { ...quiz, questionsJson: easiestFirst(quiz.questionsJson) },
				});
			} catch (err) {
				if (!active) return;
				setState({
					status: "error",
					message: messageOf(err, "Não foi possível carregar o quiz."),
				});
			}
		}

		load();
		return () => {
			active = false;
		};
	}, [classSessionId, materialId, quizId, openQuestion, store]);

	const quiz = state.status === "ready" ? state.quiz : undefined;
	const question = quiz?.questionsJson[index];
	const total = quiz?.questionsJson.length ?? 0;
	const isLast = index === total - 1;
	const canCheck = selectedOptionId !== null && certainty !== null;

	const check = useCallback(() => {
		if (!question || !selectedOptionId || !certainty) return;
		answersRef.current.set(question.id, {
			questionId: question.id,
			optionId: selectedOptionId,
			certainty,
		});
		setPhase("feedback");
	}, [question, selectedOptionId, certainty]);

	/** "Travei nesta": mostra a resposta e conta como não respondida. */
	const reveal = useCallback(() => {
		if (!question) return;
		answersRef.current.delete(question.id);
		setSelectedOptionId(null);
		setCertainty(null);
		setPhase("feedback");
	}, [question]);

	const goNext = useCallback(async (): Promise<
		"next" | "submitted" | "error" | "noop"
	> => {
		if (!quiz || phase !== "feedback") return "noop";

		if (!isLast) {
			// Quem pediu para subir aos poucos tem uma ordem fixa; para os outros, ela segue as respostas.
			if (question && !store.get(supportsAtom).gradual) {
				const answer = answersRef.current.get(question.id);
				const correct = question.options.some(
					(o) => o.correct && o.id === answer?.optionId,
				);
				const last = !correct
					? "errou"
					: answer?.certainty === "chute"
						? "chutou"
						: "sabia";
				setState({
					status: "ready",
					quiz: {
						...quiz,
						questionsJson: reorderRemaining(quiz.questionsJson, index, last),
					},
				});
			}
			openQuestion(index + 1);
			return "next";
		}

		setSubmitting(true);
		setSubmitError(null);
		try {
			const result = await trpc.quiz.submitAttempt.mutate({
				quizId: quiz.id,
				answers: [...answersRef.current.values()],
				timeSpentSeconds: Math.max(
					0,
					Math.round((Date.now() - startedAtRef.current) / 1000),
				),
			});

			const correctById = new Map(
				result.results.map((r) => [r.questionId, r.correct]),
			);
			setLastResult({
				quizId: quiz.id,
				classSessionId: quiz.classSessionId,
				score: result.score,
				correct: result.correct,
				total: result.total,
				topics: quiz.questionsJson.map((q) => ({
					questionId: q.id,
					label: q.topic,
					correct: correctById.get(q.id) ?? false,
					certainty: answersRef.current.get(q.id)?.certainty,
					source: q.source?.title,
				})),
			});
			return "submitted";
		} catch (err) {
			// As respostas continuam guardadas: tocar de novo tenta enviar outra vez.
			setSubmitError(messageOf(err, "Não foi possível enviar suas respostas."));
			return "error";
		} finally {
			setSubmitting(false);
		}
	}, [
		quiz,
		question,
		phase,
		isLast,
		index,
		openQuestion,
		setLastResult,
		store,
	]);

	return {
		status: state.status,
		errorMessage: state.status === "error" ? state.message : undefined,
		quizId: quiz?.id,
		question,
		sources: sourceTitles(quiz?.questionsJson ?? []),
		index,
		total,
		isLast,
		phase,
		selectedOptionId,
		selectOption: setSelectedOptionId,
		certainty,
		setCertainty,
		canCheck,
		check,
		reveal,
		goNext,
		submitting,
		submitError,
	} as const;
}
