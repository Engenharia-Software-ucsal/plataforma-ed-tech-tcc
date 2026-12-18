import type { Certainty, TrpcQuizQuestion } from "@/utils/trpc";

export type { TrpcQuiz, TrpcQuizOption, TrpcQuizQuestion } from "@/utils/trpc";

/** Letras exibidas nas alternativas — o backend não envia isso, é só de UI. */
export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Documentos de onde saíram as perguntas, sem repetir e na ordem em que aparecem. */
export function sourceTitles(questions: TrpcQuizQuestion[]): string[] {
	return [...new Set(questions.flatMap((q) => q.source?.title ?? []))];
}

export const CERTAINTY_LABEL: Record<Certainty, string> = {
	chute: "Chutei",
	acho: "Acho que sim",
	certeza: "Tenho certeza",
};
export const CERTAINTY_OPTIONS = Object.keys(CERTAINTY_LABEL) as Certainty[];

/** O que cada escolha quer dizer, para quem prefere não ter de adivinhar. */
export const CERTAINTY_MEANING: Record<Certainty, string> = {
	chute: "Não sabia. Escolhi uma.",
	acho: "Tenho uma ideia, mas com dúvida.",
	certeza: "Sei explicar por que é essa.",
};

/** Alternativas que falam das outras perdem o sentido se uma delas sumir. */
const REFERS_TO_OTHERS =
	/\b([Aa]nteriores|acima|abaixo|alternativas?|[Nn]enhuma d?[ae]las|[A-D] e [A-D])\b/;

/**
 * Deixa três alternativas, tirando uma errada. Qual sai depende só do id da pergunta: é
 * sempre a mesma, e a posição da certa continua equilibrada. A correção é feita pelo id.
 */
export function withFewerOptions(question: TrpcQuizQuestion): TrpcQuizQuestion {
	const wrong = question.options.filter((option) => !option.correct);
	if (
		question.options.length <= 3 ||
		question.options.some((option) => REFERS_TO_OTHERS.test(option.text))
	) {
		return question;
	}
	const seed = [...question.id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
	const removed = wrong[seed % wrong.length];
	return {
		...question,
		options: question.options.filter((option) => option !== removed),
	};
}

/** A pergunta como é lida em voz alta, com as alternativas. */
export function questionToSpeech(question: TrpcQuizQuestion): string {
	return [
		question.text,
		...question.options.map(
			(option, index) => `${OPTION_LETTERS[index] ?? ""}: ${option.text}.`,
		),
	].join("\n");
}

/** Compara a resposta com a certeza declarada, para o aluno perceber o que sabe de fato. */
export function certaintyFeedback(
	correct: boolean,
	certainty: Certainty | null,
): string {
	if (!certainty) return "Tudo bem travar. Veja o porquê e siga.";
	if (correct) {
		return {
			chute: "Você chutou e acertou. Vale rever para fixar.",
			acho: "Você marcou “Acho que sim”. Pode confiar mais.",
			certeza: "Você tinha certeza, e sabia mesmo.",
		}[certainty];
	}
	return {
		chute: "Você avisou que era chute. Veja o porquê e siga.",
		acho: "Você não tinha certeza, e é bom ter notado.",
		certeza: "Você tinha certeza. Esta é a que mais vale rever.",
	}[certainty];
}
