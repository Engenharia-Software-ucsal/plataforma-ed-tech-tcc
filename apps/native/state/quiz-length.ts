import { atom } from "jotai";
import { storedAtom } from "@/lib/stored-atom";
import { supportsAtom } from "@/state/learning";

/** Os mesmos valores que o servidor aceita (`QUIZ_QUESTION_COUNTS`). */
export const QUIZ_LENGTHS = [3, 5, 10] as const;
export type QuizLength = (typeof QUIZ_LENGTHS)[number];

export const QUIZ_LENGTH_LABEL: Record<QuizLength, string> = {
	3: "Rápido",
	5: "Padrão",
	10: "Completo",
};

/** `chosen` nulo = o aluno ainda não escolheu, vale a sugestão. */
export const quizLengthPreferenceAtom = storedAtom<{
	chosen: QuizLength | null;
}>("quiz_length", { chosen: null });

/** Perguntas por quiz. Sem escolha: 5, ou 3 para quem ativou "Um quiz por vez". */
export const quizLengthAtom = atom(
	(get): QuizLength =>
		get(quizLengthPreferenceAtom).chosen ??
		(get(supportsAtom).oneAtATime ? 3 : 5),
	(_get, set, chosen: QuizLength) => set(quizLengthPreferenceAtom, { chosen }),
);
