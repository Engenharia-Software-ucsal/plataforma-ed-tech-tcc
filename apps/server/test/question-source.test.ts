import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { courseMaterials, materialChunks, quizzes } from "../src/db/schema/index.js";
import { enrollUserInClasses } from "../src/services/class-enrollment.service.js";
import { findSource } from "../src/services/quiz/question-source.js";
import {
	callerFor,
	createClassSession,
	createTestDatabase,
	createUser,
	type TestDatabase,
} from "./helpers/pglite-db.js";

const materials = [
	{
		id: "m1",
		title: "Slides BPMN.pdf",
		url: "https://x/1",
		texts: ["O gateway exclusivo permite que apenas um dos\ncaminhos de saída seja seguido."],
	},
	{
		id: "m2",
		title: "Normalização.pdf",
		url: "https://x/2",
		texts: ["A segunda forma normal proíbe dependência parcial da chave."],
	},
];

describe("findSource", () => {
	it("acha o documento pelo trecho, mesmo com quebra de linha e pontuação diferentes", () => {
		const source = findSource(
			{ sourceExcerpt: "o gateway exclusivo permite que “apenas um dos caminhos de saída” seja seguido" },
			materials,
		);
		expect(source?.title).toBe("Slides BPMN.pdf");
	});

	it("o trecho vale mais do que o título informado pela IA", () => {
		const source = findSource(
			{
				sourceExcerpt: "A segunda forma normal proíbe dependência parcial da chave",
				sourceTitle: "Slides BPMN.pdf",
			},
			materials,
		);
		expect(source?.materialId).toBe("m2");
	});

	it("usa o título da IA só se ele existir na aula", () => {
		const sourceExcerpt = "texto reescrito que não está em arquivo nenhum";
		expect(findSource({ sourceExcerpt, sourceTitle: "Normalização.pdf" }, materials)?.materialId).toBe("m2");
		expect(findSource({ sourceExcerpt, sourceTitle: "Inventado.pdf" }, materials)).toBeNull();
		expect(findSource({ sourceExcerpt: "chave" }, materials)).toBeNull();
	});
});

describe("fonte na rota do quiz", () => {
	let t: TestDatabase;
	beforeAll(async () => {
		t = await createTestDatabase();
	}, 60_000);
	afterAll(() => t.close());

	it("devolve o documento e tira o título repetido do trecho, inclusive em quiz antigo", async () => {
		const user = await createUser(t.db, "fonte@ucsal.edu.br");
		const session = await createClassSession(t.db, "Processos");
		await enrollUserInClasses(t.db, user.id, [session.id]);
		const [pdf] = await t.db
			.insert(courseMaterials)
			.values({
				classSessionId: session.id,
				title: "Slides BPMN.pdf",
				fileUrl: "https://drive.google.com/file/d/1",
				materialType: "pdf",
				ingestionStatus: "ready",
			})
			.returning();
		await t.db.insert(materialChunks).values({
			courseMaterialId: pdf!.id,
			chunkIndex: 0,
			content: materials[0]!.texts[0]!,
			embedding: [1],
			embeddingModel: "teste",
		});
		const question = (id: string, sourceExcerpt: string) => ({
			id,
			topic: "BPMN",
			text: "?",
			options: [{ id: "a", text: "a", correct: true }],
			explanation: "e",
			sourceExcerpt,
		});
		const [quiz] = await t.db
			.insert(quizzes)
			.values({
				classSessionId: session.id,
				title: "Quiz",
				difficulty: "medio",
				questionsJson: [
					question("q1", "[Slides BPMN.pdf] O gateway exclusivo permite que apenas um dos caminhos"),
					question("q2", "isto não está em nenhum material desta aula"),
				],
			})
			.returning();

		const result = await callerFor(t.db, user).quiz.getById({ quizId: quiz!.id });
		expect(result.questionsJson[0]).toMatchObject({
			sourceExcerpt: "O gateway exclusivo permite que apenas um dos caminhos",
			source: {
				materialId: pdf!.id,
				title: "Slides BPMN.pdf",
				url: "https://drive.google.com/file/d/1",
			},
		});
		expect(result.questionsJson[1]?.source).toBeNull();
	});
});
