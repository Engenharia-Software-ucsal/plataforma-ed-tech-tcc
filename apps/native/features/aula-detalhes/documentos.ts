import type { MaterialReading } from "@/features/aula-detalhes/materiais";
import type { IngestionReason } from "@/utils/trpc";

export type ClassDocument = {
	id: string;
	name: string;
	/** Ausente enquanto o servidor não responde. */
	reading?: MaterialReading;
};

/** Por que a leitura não deu certo e o que o aluno pode esperar. */
const REASON: Record<IngestionReason, string> = {
	no_file: "O item do Classroom não tem arquivo no Drive.",
	scanned: "As páginas são fotos ou escaneadas, sem texto para ler.",
	format: "O app lê só PDF por enquanto.",
	ai_limit:
		"O serviço de IA que lê os arquivos está sem limite agora. O arquivo não tem problema.",
	error: "Algo falhou durante a leitura.",
};

export function failureText(reading: MaterialReading): string {
	return REASON[reading.reason ?? "error"];
}

export function groupDocuments(documents: ClassDocument[]) {
	const withStatus = (...wanted: string[]) =>
		documents.filter(({ reading }) =>
			reading ? wanted.includes(reading.status) : false,
		);
	return {
		ready: withStatus("ready"),
		reading: withStatus("processing", "pending"),
		/** Vale tentar de novo. */
		failed: withStatus("failed"),
		/** Tentar de novo dá no mesmo. */
		unsupported: withStatus("unsupported"),
		checking: documents.some(({ reading }) => !reading),
	};
}

/** Uma linha com o andamento. Ex.: "3 de 8 prontos · 2 na fila · 3 não deram certo". */
export function documentsSummary(documents: ClassDocument[]): string {
	if (documents.length === 0) return "Nenhum documento publicado ainda";
	const { ready, reading, failed, unsupported, checking } =
		groupDocuments(documents);
	if (checking) return "Consultando a leitura…";
	const problems = failed.length + unsupported.length;
	return [
		`${ready.length} de ${documents.length} ${documents.length === 1 ? "pronto" : "prontos"}`,
		reading.length > 0 ? `${reading.length} na fila` : null,
		problems > 0
			? `${problems} não ${problems === 1 ? "deu" : "deram"} certo`
			: null,
	]
		.filter(Boolean)
		.join(" · ");
}
