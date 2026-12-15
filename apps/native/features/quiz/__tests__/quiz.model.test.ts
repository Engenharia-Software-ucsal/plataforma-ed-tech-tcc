import {
	questionToSpeech,
	type TrpcQuizQuestion,
	withFewerOptions,
} from "@/features/quiz/quiz.model";

function question(
	id: string,
	right: number,
	texts = ["um", "dois", "três", "quatro"],
) {
	return {
		id,
		topic: "T",
		text: "Pergunta?",
		options: texts.map((text, index) => ({
			id: `${id}-${index}`,
			text,
			correct: index === right,
		})),
	} as TrpcQuizQuestion;
}

describe("withFewerOptions", () => {
	it("tira sempre a mesma errada e nunca a certa", () => {
		for (let i = 0; i < 40; i++) {
			const q = question(`q${i}`, i % 4);
			const trimmed = withFewerOptions(q);
			expect(trimmed.options).toHaveLength(3);
			expect(trimmed.options.filter((o) => o.correct)).toHaveLength(1);
			expect(withFewerOptions(q)).toEqual(trimmed);
		}
	});

	it("não mexe quando uma alternativa fala das outras", () => {
		for (const last of [
			"Todas as anteriores",
			"Nenhuma das alternativas",
			"A e B",
			"Nenhuma delas",
		]) {
			const q = question("q", 0, ["um", "dois", "três", last]);
			expect(withFewerOptions(q).options).toHaveLength(4);
		}
	});
});

it("a leitura em voz alta inclui as alternativas com a letra da tela", () => {
	expect(questionToSpeech(question("q", 0, ["um", "dois"]))).toBe(
		"Pergunta?\nA: um.\nB: dois.",
	);
});
