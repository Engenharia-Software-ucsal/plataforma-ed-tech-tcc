import { describe, expect, it, vi } from "vitest";
import { createClassroomMetadataContextRetriever } from "../src/services/quiz/context-retriever.js";
import { createFakeQuizGenerator } from "../src/services/quiz/fake-generator.js";
import type {
	ContextRetriever,
	QuizGenerator,
	QuizQuestionDraft,
	StoredQuizQuestion,
} from "../src/services/quiz/ports.js";
import {
	drawQuiz,
	ensureBank,
	pickQuestions,
	seenQuestionIds,
	shuffle,
	topUpsSettled,
} from "../src/services/quiz/question-bank.service.js";
import { createClassroomMockDatabase } from "./helpers/classroom-mock-db.js";

const CLASS_ID = "11111111-1111-4111-8111-111111111111";

function stored(n: number): StoredQuizQuestion[] {
	return Array.from({ length: n }, (_, i) => ({
		id: `q${i}`,
		topic: "t",
		text: `pergunta ${i}`,
		explanation: "e",
		sourceExcerpt: "s",
		options: [
			{ id: `q${i}-a`, text: "a", correct: true },
			{ id: `q${i}-b`, text: "b", correct: false },
		],
	}));
}

function drafts(prefix: string, n: number): QuizQuestionDraft[] {
	return Array.from({ length: n }, (_, i) => ({
		topic: "t",
		text: `${prefix} ${i}`,
		options: [
			{ text: "a", correct: true },
			{ text: "b", correct: false },
		],
		explanation: "e",
		sourceExcerpt: "s",
		difficulty: (["facil", "medio", "dificil"] as const)[i % 3],
	}));
}

function deps(over: { generator?: QuizGenerator; retriever?: ContextRetriever } = {}) {
	const generator: QuizGenerator = over.generator ?? {
		id: "teste:modelo",
		generate: vi.fn(async () => drafts("nova", 12)),
	};
	const retriever: ContextRetriever = over.retriever ?? {
		getContext: vi.fn(async () => ["contexto"]),
	};
	return { contextRetriever: retriever, quizGenerator: generator };
}

function readyMaterial(id: string, ingestedAt: string) {
	return {
		id,
		classSessionId: CLASS_ID,
		title: id,
		materialType: "pdf",
		ingestionStatus: "ready",
		ingestedAt: new Date(ingestedAt),
	};
}

describe("shuffle e pickQuestions", () => {
	it("shuffle mantém os mesmos itens, sem alterar a lista original", () => {
		const original = [1, 2, 3, 4, 5];
		const result = shuffle(original);
		expect([...result].sort()).toEqual(original);
		expect(original).toEqual([1, 2, 3, 4, 5]);
	});

	it("sorteia só entre as perguntas que o aluno ainda não viu", () => {
		const picked = pickQuestions(stored(10), new Set(["q0", "q1", "q2", "q3", "q4"]), 5);
		expect(picked.map((q) => q.id).sort()).toEqual(["q5", "q6", "q7", "q8", "q9"]);
	});

	it("completa com perguntas já vistas quando restam poucas novas", () => {
		const picked = pickQuestions(stored(10), new Set(["q0", "q1", "q2", "q3", "q4", "q5", "q6", "q7"]), 5);
		expect(picked).toHaveLength(5);
		expect(new Set(picked.map((q) => q.id)).size).toBe(5);
		expect(picked.map((q) => q.id)).toEqual(expect.arrayContaining(["q8", "q9"]));
	});

	it("recomeça o ciclo quando o aluno já viu tudo", () => {
		const all = new Set(stored(10).map((q) => q.id));
		expect(pickQuestions(stored(10), all, 5)).toHaveLength(5);
	});

	it("devolve menos perguntas quando o banco é menor que o pedido", () => {
		expect(pickQuestions(stored(3), new Set(), 5)).toHaveLength(3);
	});
});

describe("seenQuestionIds", () => {
	it("junta as perguntas respondidas por aquele aluno, em qualquer quiz", async () => {
		const db = createClassroomMockDatabase();
		db.attemptsStore.push(
			{ id: "1", userId: "ana", answersJson: [{ questionId: "q1" }, { questionId: "q2" }] },
			{ id: "2", userId: "ana", answersJson: [{ questionId: "q2" }, { questionId: "q3" }] },
			{ id: "3", userId: "davi", answersJson: [{ questionId: "q9" }] },
		);

		expect([...(await seenQuestionIds(db, "ana"))].sort()).toEqual(["q1", "q2", "q3"]);
	});
});

describe("ensureBank", () => {
	it("gera o banco na primeira vez, com identificação de quem gerou, e o reaproveita depois", async () => {
		const db = createClassroomMockDatabase();
		const d = deps();
		const scope = { classSessionId: CLASS_ID, materialId: null };

		const first = await ensureBank(db, d, scope);
		const second = await ensureBank(db, d, scope);

		expect(first.generator).toBe("teste:modelo");
		expect((first.questionsJson as unknown[]).length).toBe(12);
		expect(second.id).toBe(first.id);
		expect(d.quizGenerator.generate).toHaveBeenCalledTimes(1);
		expect(d.quizGenerator.generate).toHaveBeenCalledWith(
			expect.objectContaining({ minQuestions: 5, maxQuestions: 10 }),
		);
	});

	it("mantém bancos separados para a aula inteira e para cada documento", async () => {
		const db = createClassroomMockDatabase();
		const d = deps();

		await ensureBank(db, d, { classSessionId: CLASS_ID, materialId: null });
		await ensureBank(db, d, { classSessionId: CLASS_ID, materialId: "m1" });
		await ensureBank(db, d, { classSessionId: CLASS_ID, materialId: "m1" });

		expect(db.banksStore).toHaveLength(2);
		expect(d.contextRetriever.getContext).toHaveBeenCalledWith(CLASS_ID, { materialIds: ["m1"] });
		expect(d.contextRetriever.getContext).toHaveBeenCalledWith(CLASS_ID, { materialIds: undefined });
	});

	it("com IA real, ignora o banco de exemplo e gera um novo", async () => {
		const db = createClassroomMockDatabase();
		const scope = { classSessionId: CLASS_ID, materialId: null };
		const sampleDeps = { contextRetriever: deps().contextRetriever, quizGenerator: createFakeQuizGenerator() };
		const sample = await ensureBank(db, sampleDeps, scope);
		expect(sample.generator).toBe("sample");

		const real = await ensureBank(db, deps(), scope);

		expect(real.id).not.toBe(sample.id);
		expect(real.generator).toBe("teste:modelo");
		expect(db.banksStore).toHaveLength(2);
	});

	it("sem IA real, reaproveita o banco de exemplo", async () => {
		const db = createClassroomMockDatabase();
		const scope = { classSessionId: CLASS_ID, materialId: null };
		const d = { contextRetriever: deps().contextRetriever, quizGenerator: createFakeQuizGenerator() };

		const first = await ensureBank(db, d, scope);
		const second = await ensureBank(db, d, scope);

		expect(second.id).toBe(first.id);
		expect(db.banksStore).toHaveLength(1);
	});

	it("soma perguntas novas só dos PDFs lidos depois da última geração", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(readyMaterial("m1", "2026-11-01T10:00:00Z"));
		const generate = vi
			.fn()
			.mockResolvedValueOnce(drafts("velha", 10))
			.mockResolvedValueOnce(drafts("nova", 10));
		const d = deps({ generator: { id: "teste:modelo", generate } });
		const scope = { classSessionId: CLASS_ID, materialId: null };

		const first = await ensureBank(db, d, scope);
		expect(first.sourceIngestedAt).toEqual(new Date("2026-11-01T10:00:00Z"));

		await topUpsSettled();
		db.materialsStore.push(readyMaterial("m2", "2026-11-05T10:00:00Z"));
		const second = await ensureBank(db, d, scope);

		expect(second.id).toBe(first.id);
		expect((second.questionsJson as unknown[]).length).toBe(20);
		expect(second.sourceIngestedAt).toEqual(new Date("2026-11-05T10:00:00Z"));
		expect(d.contextRetriever.getContext).toHaveBeenCalledWith(CLASS_ID, { materialIds: ["m2"] });
		expect(generate).toHaveBeenCalledTimes(2);
	});

	it("não duplica perguntas iguais ao somar as novas", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(readyMaterial("m1", "2026-11-01T10:00:00Z"));
		const generate = vi
			.fn()
			.mockResolvedValueOnce(drafts("igual", 10))
			.mockResolvedValueOnce([...drafts("igual", 3), ...drafts("outra", 2)]);
		const d = deps({ generator: { id: "teste:modelo", generate } });
		const scope = { classSessionId: CLASS_ID, materialId: null };

		await ensureBank(db, d, scope);
		await topUpsSettled();
		db.materialsStore.push(readyMaterial("m2", "2026-11-05T10:00:00Z"));
		const merged = await ensureBank(db, d, scope);

		expect((merged.questionsJson as unknown[]).length).toBe(12);
	});

	it("se a ampliação falhar, usa o banco que já existe e tenta de novo depois", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(readyMaterial("m1", "2026-11-01T10:00:00Z"));
		const generate = vi
			.fn()
			.mockResolvedValueOnce(drafts("velha", 10))
			.mockRejectedValueOnce(new Error("provedor fora"))
			.mockResolvedValueOnce(drafts("nova", 10));
		const d = deps({ generator: { id: "teste:modelo", generate } });
		const scope = { classSessionId: CLASS_ID, materialId: null };

		const first = await ensureBank(db, d, scope);
		await topUpsSettled();
		db.materialsStore.push(readyMaterial("m2", "2026-11-05T10:00:00Z"));

		const failed = await ensureBank(db, d, scope);
		expect((failed.questionsJson as unknown[]).length).toBe(10);
		expect(failed.sourceIngestedAt).toEqual(first.sourceIngestedAt);

		await topUpsSettled();
		const retried = await ensureBank(db, d, scope);
		expect((retried.questionsJson as unknown[]).length).toBe(20);
	});

	it("banco de um único documento não é ampliado", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(readyMaterial("m1", "2026-11-01T10:00:00Z"));
		const d = deps();
		const scope = { classSessionId: CLASS_ID, materialId: "m1" };

		await ensureBank(db, d, scope);
		db.materialsStore[0].ingestedAt = new Date("2026-11-09T10:00:00Z");
		await ensureBank(db, d, scope);

		expect(d.quizGenerator.generate).toHaveBeenCalledTimes(1);
	});
});

describe("completar o banco até a meta", () => {
	const scope = { classSessionId: CLASS_ID, materialId: null };
	const chunks = Array.from({ length: 14 }, (_, i) => `conteúdo do trecho${i}`);
	const retriever = { getContext: vi.fn(async () => chunks) };
	/** Uma pergunta diferente por vez, sempre apoiada num dos trechos recebidos. */
	function unique() {
		let n = 0;
		return vi.fn(
			async ({ context, maxQuestions, mix }: Parameters<QuizGenerator["generate"]>[0]) =>
				drafts("x", maxQuestions).map((d, i) => ({
					...d,
					difficulty: i < mix.facil ? "facil" as const : i < mix.facil + mix.medio ? "medio" as const : "dificil" as const,
					text: `assunto${n++} detalhe${n}`,
					sourceExcerpt: context[i % context.length] as string,
				})),
		);
	}
	const saved = (db: any, i = 0) => db.banksStore[i].questionsJson as StoredQuizQuestion[];

	it("entrega a primeira leva na hora e chega a 40 em segundo plano, uma vez só", async () => {
		const db = createClassroomMockDatabase();
		const generate = unique();
		const d = deps({ generator: { id: "teste:modelo", generate }, retriever });

		const first = await ensureBank(db, d, scope);
		expect(first.questionsJson).toHaveLength(20);
		await topUpsSettled();
		expect(saved(db)).toHaveLength(40);
		expect(generate).toHaveBeenCalledTimes(2);

		// A segunda leva começa pelos trechos que a primeira não usou.
		const [one, two] = generate.mock.calls.map(([input]) => input);
		expect(chunks.filter((c) => !one?.context.includes(c)).every((c) => two?.context.includes(c))).toBe(true);
		expect((two as any).avoid).toHaveLength(20);

		await ensureBank(db, d, scope);
		await topUpsSettled();
		expect(generate).toHaveBeenCalledTimes(2);
	});

	it("completa um banco antigo sem perder as perguntas dele", async () => {
		const db = createClassroomMockDatabase();
		const old = stored(10);
		db.banksStore.push({
			id: "velho", classSessionId: CLASS_ID, courseMaterialId: null, generator: "teste:modelo",
			questionsJson: old, sourceIngestedAt: null, createdAt: new Date(), updatedAt: new Date(),
		});
		const d = deps({ generator: { id: "teste:modelo", generate: unique() }, retriever });

		expect((await ensureBank(db, d, scope)).questionsJson).toHaveLength(10);
		await topUpsSettled();
		expect(saved(db)).toHaveLength(40);
		const count = (level: string) => saved(db).filter((q) => (q.difficulty ?? "medio") === level).length;
		expect([count("facil"), count("medio"), count("dificil")]).toEqual([10, 18, 12]);
		expect(saved(db).slice(0, 10).map((q) => q.id)).toEqual(old.map((q) => q.id));
	});

	it("se falhar, o quiz segue com o que há e não insiste em seguida", async () => {
		const db = createClassroomMockDatabase();
		const good = unique();
		const generate = vi.fn(good).mockImplementationOnce(good).mockRejectedValue(new Error("sem créditos"));
		const onTopUpError = vi.fn();
		const d = { ...deps({ generator: { id: "teste:modelo", generate }, retriever }), onTopUpError };

		await ensureBank(db, d, scope);
		await topUpsSettled();
		expect(saved(db)).toHaveLength(20);
		expect(onTopUpError).toHaveBeenCalledTimes(1);

		await ensureBank(db, d, scope);
		await topUpsSettled();
		expect(generate).toHaveBeenCalledTimes(2);
	});

	it("documento novo que chega no meio não perde perguntas: entra no quiz seguinte", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(readyMaterial("m1", "2026-11-01T10:00:00Z"));
		const d = deps({ generator: { id: "teste:modelo", generate: unique() }, retriever });
		const first = await ensureBank(db, d, scope);

		db.materialsStore.push(readyMaterial("m2", "2026-11-05T10:00:00Z"));
		const during = await ensureBank(db, d, scope);
		expect(during.sourceIngestedAt).toEqual(first.sourceIngestedAt);
		await topUpsSettled();
		expect(saved(db)).toHaveLength(40);

		const after = await ensureBank(db, d, scope);
		expect(after.questionsJson).toHaveLength(60);
		expect(after.sourceIngestedAt).toEqual(new Date("2026-11-05T10:00:00Z"));
		await topUpsSettled();
		expect(saved(db)).toHaveLength(60);
	});

	it("para quando a IA só devolve repetidas", async () => {
		const db = createClassroomMockDatabase();
		const generate = vi.fn(async () => drafts("nova", 12));
		const d = deps({ generator: { id: "teste:modelo", generate }, retriever });

		await ensureBank(db, d, scope);
		await topUpsSettled();
		await ensureBank(db, d, scope);
		await topUpsSettled();
		expect(saved(db)).toHaveLength(12);
		expect(generate).toHaveBeenCalledTimes(2);
	});
});

describe("perguntas feitas a partir de avisos", () => {
	const scope = { classSessionId: CLASS_ID, materialId: null };
	const notice = {
		id: "aviso",
		classSessionId: CLASS_ID,
		title: "Aviso: Boa tarde, pessoal!",
		fileUrl: "",
		materialType: "announcement",
		ingestionStatus: "pending",
		summary:
			"Boa tarde, pessoal! A prova da segunda unidade será na sala 202, às dezenove horas.",
	};
	const fromNotice = (n: number) =>
		stored(n).map((q) => ({
			...q,
			id: `aviso-${q.id}`,
			sourceExcerpt:
				"A prova da segunda unidade será na sala 202, às dezenove horas.",
		}));
	const bankOf = (questionsJson: StoredQuizQuestion[]) => ({
		id: "antigo",
		classSessionId: CLASS_ID,
		courseMaterialId: null,
		generator: "outro:modelo",
		questionsJson,
		sourceIngestedAt: new Date("2026-12-14T10:00:00Z"),
		createdAt: new Date("2026-12-14T10:00:00Z"),
		updatedAt: new Date("2026-12-14T10:00:00Z"),
	});

	it("não usa um banco que só tem perguntas de aviso: gera outro dos documentos", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(notice, readyMaterial("m1", "2026-12-14T09:00:00Z"));
		db.banksStore.push(bankOf(fromNotice(10)));
		const d = deps();

		const bank = await ensureBank(db, d, scope);

		expect(d.quizGenerator.generate).toHaveBeenCalledTimes(1);
		expect(bank.id).not.toBe("antigo");
	});

	it("num banco misto, sorteia só as que vieram de documento", async () => {
		const db = createClassroomMockDatabase();
		db.materialsStore.push(notice, readyMaterial("m1", "2026-12-14T09:00:00Z"));
		db.banksStore.push(bankOf([...fromNotice(7), ...stored(3)]));
		const d = deps();

		const bank = await ensureBank(db, d, scope);

		expect(
			(bank.questionsJson as StoredQuizQuestion[]).map((q) => q.id),
		).toEqual(["q0", "q1", "q2"]);
	});

	it("sem leitura de PDF, o contexto também deixa de fora avisos e atividades", async () => {
		const db = createClassroomMockDatabase();
		const retriever = createClassroomMetadataContextRetriever(db);
		db.materialsStore.push(notice);
		expect(await retriever.getContext(CLASS_ID)).toEqual([]);

		db.materialsStore.push({
			...notice,
			id: "pdf",
			title: "Slides.pdf",
			materialType: "pdf",
			summary: "Normalização até a 3FN.",
		});
		expect(await retriever.getContext(CLASS_ID)).toEqual([
			"[Slides.pdf] Normalização até a 3FN.",
		]);
	});
});

describe("drawQuiz", () => {
	it("salva um quiz de 5 perguntas do banco, com os mesmos IDs, e título do escopo", async () => {
		const db = createClassroomMockDatabase();
		const quiz = await drawQuiz(db, deps(), {
			userId: "ana",
			classSessionId: CLASS_ID,
			materialId: null,
			scopeLabel: "Todos os materiais",
		});

		const bankIds = new Set(
			(db.banksStore[0].questionsJson as StoredQuizQuestion[]).map((q) => q.id),
		);
		const questions = quiz.questionsJson as StoredQuizQuestion[];
		expect(questions).toHaveLength(5);
		expect(questions.every((q) => bankIds.has(q.id))).toBe(true);
		expect(quiz.title).toContain("Todos os materiais");
		expect(db.quizzesStore).toHaveLength(1);
	});

	it("sobe o nível de quem acerta, desce o de quem erra e ignora outra matéria", async () => {
		const db = createClassroomMockDatabase();
		const levels = ["facil", "medio", "dificil"] as const;
		db.banksStore.push({
			id: "b", classSessionId: CLASS_ID, courseMaterialId: null, generator: "teste:modelo", sourceIngestedAt: null,
			questionsJson: stored(60).map((q, i) => ({ ...q, difficulty: levels[i % 3], bankComplete: true })),
			createdAt: new Date(), updatedAt: new Date(),
		});
		const draw = async (userId: string) => {
			const quiz = await drawQuiz(db, deps(), { userId, classSessionId: CLASS_ID, materialId: null, scopeLabel: "x" });
			return { quiz, got: (quiz.questionsJson as StoredQuizQuestion[]).map((q) => q.difficulty) };
		};
		const answer = (userId: string, quiz: any, correct: boolean, certainty = "certeza", quizId = quiz.id) =>
			db.attemptsStore.push({
				id: crypto.randomUUID(), userId, quizId, createdAt: new Date(),
				answersJson: quiz.questionsJson.map((q: StoredQuizQuestion) => ({
					questionId: q.id, certainty, optionId: q.options.find((o) => o.correct === correct)?.id,
				})),
			});

		const start = ["facil", "medio", "medio", "medio", "dificil"];
		const ana = await draw("ana");
		expect(ana.got).toEqual(start);
		expect(ana.quiz.questionsJson).not.toContainEqual(expect.objectContaining({ bankComplete: true }));
		answer("ana", ana.quiz, true);
		expect((await draw("ana")).got).toEqual(["medio", "medio", "dificil", "dificil", "dificil"]);

		const bia = await draw("bia");
		answer("bia", bia.quiz, false);
		expect((await draw("bia")).got).toEqual(["facil", "facil", "medio", "medio", "medio"]);

		const caio = await draw("caio");
		answer("caio", caio.quiz, true, "chute");
		expect((await draw("caio")).got).toEqual(start);

		const davi = await draw("davi");
		db.quizzesStore.push({ ...davi.quiz, id: "outra", classSessionId: "outra-aula" });
		answer("davi", davi.quiz, true, "certeza", "outra");
		expect((await draw("davi")).got).toEqual(start);
	});
});
