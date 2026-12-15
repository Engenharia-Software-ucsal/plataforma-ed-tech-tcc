import { eq, inArray } from "drizzle-orm";
import { courseMaterials, materialChunks } from "../../db/schema/index.js";
import type { StoredQuizQuestion } from "./ports.js";

export type QuestionSource = {
	materialId: string;
	title: string;
	url: string;
};

type SourceMaterial = { id: string; title: string; url: string; texts: string[] };

/** Palavras seguidas que bastam para dizer que o trecho saiu daquele documento. */
const MIN_SHARED_WORDS = 8;

/** Só letras e números: PDF e IA divergem em aspas, hífens e quebras de linha. */
function words(text: string): string[] {
	return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** O contexto vai à IA como "[título] texto", e às vezes ela copia o título junto. */
export function splitLabel(excerpt: string, titles: string[]) {
	const title = titles.find((t) => excerpt.startsWith(`[${t}]`));
	return title === undefined
		? { title: null, text: excerpt }
		: { title, text: excerpt.slice(title.length + 2).trim() };
}

/**
 * De qual documento saiu a pergunta, da prova mais forte para a mais fraca: o quiz era de um
 * arquivo só; o trecho está no texto do arquivo; a IA informou um título que existe na aula.
 * Sem nenhuma delas devolve `null`, e o app não mostra fonte em vez de arriscar uma.
 */
export function findSource(
	question: Pick<StoredQuizQuestion, "sourceExcerpt" | "materialId" | "sourceTitle">,
	materials: SourceMaterial[],
): QuestionSource | null {
	const asSource = (m: SourceMaterial | undefined) =>
		m ? { materialId: m.id, title: m.title, url: m.url } : null;

	const known = materials.find((m) => m.id === question.materialId);
	if (known) return asSource(known);

	const label = splitLabel(
		question.sourceExcerpt,
		materials.map((m) => m.title),
	);
	const excerpt = words(label.text);
	const size = Math.min(excerpt.length, MIN_SHARED_WORDS);
	// Trecho curto demais ("chave primária") aparece em vários arquivos e não prova nada.
	if (size >= 4) {
		const windows = Array.from(
			{ length: excerpt.length - size + 1 },
			(_, i) => ` ${excerpt.slice(i, i + size).join(" ")} `,
		);
		let best: SourceMaterial | undefined;
		let bestHits = 0;
		for (const material of materials) {
			const texts = material.texts.map((text) => ` ${words(text).join(" ")} `);
			const hits = windows.filter((w) => texts.some((t) => t.includes(w))).length;
			if (hits > bestHits) {
				best = material;
				bestHits = hits;
			}
		}
		if (best) return asSource(best);
	}

	const told = (label.title ?? question.sourceTitle ?? "").replace(/^\[|\]$/g, "").trim();
	return asSource(materials.find((m) => m.title === told));
}

/** Perguntas prontas para o app, cada uma com o documento de onde saiu. */
export async function withSources(
	db: any,
	classSessionId: string,
	questions: StoredQuizQuestion[],
): Promise<Array<StoredQuizQuestion & { source: QuestionSource | null }>> {
	const materials: Array<typeof courseMaterials.$inferSelect> = await db
		.select()
		.from(courseMaterials)
		.where(eq(courseMaterials.classSessionId, classSessionId));

	const ids = materials.map((m) => m.id);
	const resolved = questions.every((q) => q.materialId && ids.includes(q.materialId));
	const readyIds = materials.filter((m) => m.ingestionStatus === "ready").map((m) => m.id);
	const chunks: Array<{ courseMaterialId: string; content: string }> =
		resolved || readyIds.length === 0
			? []
			: await db
					.select({
						courseMaterialId: materialChunks.courseMaterialId,
						content: materialChunks.content,
					})
					.from(materialChunks)
					.where(inArray(materialChunks.courseMaterialId, readyIds));

	const candidates = materials.map((m) => ({
		id: m.id,
		title: m.title,
		url: m.fileUrl,
		texts: [
			...chunks.filter((c) => c.courseMaterialId === m.id).map((c) => c.content),
			...(m.summary ? [m.summary] : []),
		],
	}));
	const titles = candidates.map((m) => m.title);

	return questions.map((question) => ({
		...question,
		sourceExcerpt: splitLabel(question.sourceExcerpt, titles).text,
		source: findSource(question, candidates),
	}));
}
