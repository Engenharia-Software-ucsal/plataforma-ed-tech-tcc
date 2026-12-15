import type { ClassroomFile } from "@/features/aula-detalhes/aulaDetalhes.model";
import { type Deadline, dueLabel } from "@/features/hoje/deadlines";
import type { IngestionReason, IngestionStatus } from "@/utils/trpc";

const GROUPS = [
	{ title: "Atividades", types: ["assignment"] },
	{ title: "Arquivos", types: ["pdf", "xlsx"] },
	{ title: "Vídeos e links", types: ["video", "link"] },
];

/** Atividades primeiro, porque têm prazo. Grupo vazio não aparece. */
export function groupMaterials(files: ClassroomFile[]) {
	return GROUPS.map(({ title, types }) => ({
		title,
		files: files.filter((file) => types.includes(file.materialType ?? "pdf")),
	})).filter((group) => group.files.length > 0);
}

/** O servidor chama de "pdf" tudo o que não reconhece, então vale a extensão do nome. */
function fileKind(file: ClassroomFile): string {
	if (file.materialType === "video") return "Vídeo";
	if (file.materialType === "link") return "Link";
	if (file.materialType === "xlsx") return "Planilha";
	const extension = file.name.match(/\.([a-z0-9]{2,4})$/i)?.[1];
	return extension ? extension.toUpperCase() : "Arquivo";
}

const REASON: Record<IngestionReason, string> = {
	no_file: "sem quiz: não há arquivo no Drive",
	scanned: "sem quiz: páginas escaneadas",
	format: "sem quiz: formato não suportado",
	ai_limit: "sem quiz por enquanto: IA sem limite",
	error: "sem quiz: não deu para ler",
};

export type MaterialReading = {
	status: IngestionStatus;
	reason?: IngestionReason | null;
};

function readingLabel(reading?: MaterialReading): string | null {
	switch (reading?.status) {
		case "pending":
			return "na fila para leitura";
		case "processing":
			return "lendo agora";
		case "failed":
			return reading.reason === "ai_limit"
				? REASON.ai_limit
				: "a leitura falhou";
		case "unsupported":
			return REASON[reading.reason ?? "error"];
		default:
			return null;
	}
}

/** A linha menor de cada material: o tipo e o que importa saber sobre ele. */
export function materialDescription(
	file: ClassroomFile,
	{
		deadline,
		reading,
		now,
	}: { deadline?: Deadline; reading?: MaterialReading; now: Date },
): string {
	if (file.materialType === "assignment") {
		if (!deadline) return "Atividade";
		const due = dueLabel(new Date(deadline.dueAt), now);
		return deadline.submitted ? "Já entregue" : `Entregar até ${due}`;
	}
	return [fileKind(file), readingLabel(reading)].filter(Boolean).join(" · ");
}

/** De onde o quiz da aula inteira tira as perguntas, ou por que ainda não dá para fazer. */
export function quizSourcesSummary(
	pdfs: Array<{ name: string; reading?: MaterialReading }>,
): { ready: boolean; message: string } {
	if (pdfs.length === 0)
		return {
			ready: false,
			message:
				"Esta aula ainda não tem PDF. O quiz é feito a partir dos PDFs que o professor publica no Classroom.",
		};
	// Sem resposta do servidor ainda, vale tentar: ele mesmo avisa se não houver material.
	const usable = pdfs.filter(
		({ reading }) => !reading || reading.status === "ready",
	);
	const waiting = pdfs.filter(
		({ reading }) =>
			reading?.status === "pending" || reading?.status === "processing",
	).length;

	if (usable.length === 0)
		return {
			ready: false,
			message:
				waiting > 0
					? "O app ainda está lendo os PDFs desta aula. O quiz libera quando o primeiro ficar pronto."
					: "Não deu para ler nenhum PDF desta aula. Em “Leitura dos documentos” você vê o motivo de cada um.",
		};

	const from =
		usable.length === 1
			? `As perguntas vêm de ${usable[0]?.name}.`
			: `As perguntas vêm de ${usable.length} documentos desta aula.`;
	const more =
		waiting === 1
			? " Mais 1 está sendo lido."
			: waiting > 1
				? ` Mais ${waiting} estão sendo lidos.`
				: "";
	return { ready: true, message: from + more };
}
