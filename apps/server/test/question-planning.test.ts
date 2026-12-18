import { describe, expect, it } from "vitest";
import {
	chunksForBatch,
	isSameQuestion,
	targetQuestionsFor,
} from "../src/services/quiz/question-planning.js";

const question = (text: string, answer: string) => ({
	text,
	options: [{ id: "1", text: answer, correct: true }],
});

describe("planejamento do banco de perguntas", () => {
	it("a meta cresce com o texto, de 10 a 40", () => {
		expect([0, 3, 5, 8, 14, 100].map(targetQuestionsFor)).toEqual([
			10, 10, 15, 24, 40, 40,
		]);
	});

	it("escolhe primeiro os trechos que renderam menos perguntas", () => {
		const context = ["[A] um dois", "[A] três quatro", "[A] cinco seis"];
		const used = [{ sourceExcerpt: "Um, dois" }, { sourceExcerpt: "cinco seis" }];
		expect(chunksForBatch(context, used, 3)).toEqual(["[A] três quatro"]);
		expect(chunksForBatch(context, used, 20)).toEqual(context);
	});

	it("reconhece a mesma pergunta com outras palavras, sem confundir as diferentes", () => {
		const base = question(
			"Qual é a principal função do MapReduce no Hadoop?",
			"Processar dados em paralelo",
		);
		expect(
			isSameQuestion(
				base,
				question(
					"No Hadoop, qual a função do MapReduce?",
					"Processar os dados em paralelo",
				),
			),
		).toBe(true);
		expect(
			isSameQuestion(
				base,
				question("Qual é a principal função do HDFS no Hadoop?", "Guardar arquivos"),
			),
		).toBe(false);
	});
});
