import { useLocalSearchParams } from "expo-router";
import { useAtomValue, useSetAtom } from "jotai";
import { useIngestionStatus } from "@/features/aula-detalhes/ingestionStatus.viewmodel";
import type { MaterialReading } from "@/features/aula-detalhes/materiais";
import {
	classDetailsMapAtom,
	deadlinesAtom,
	updateClassScheduleAtomAction,
} from "@/state/classroom";

/** A aula do endereço da tela, com os prazos dela e o andamento da leitura dos PDFs. */
export function useAulaDetalhesViewModel() {
	const { id } = useLocalSearchParams<{ id?: string }>();
	const detailsMap = useAtomValue(classDetailsMapAtom);
	const deadlines = useAtomValue(deadlinesAtom);
	const updateSchedule = useSetAtom(updateClassScheduleAtomAction);

	/** Ausente quando a aula não foi sincronizada neste aparelho. */
	const data = id ? detailsMap[id] : undefined;
	const pdfs = data?.files.filter((file) => file.materialType === "pdf") ?? [];
	const { status, retry } = useIngestionStatus(data?.id, pdfs.length > 0);
	const readingOf = (fileId: string): MaterialReading | undefined =>
		status?.materials.find((material) => material.id === fileId);

	return {
		data,
		pdfs: pdfs.map((file) => ({
			id: file.id,
			name: file.name,
			reading: readingOf(file.id),
		})),
		deadlines: deadlines.filter((deadline) => deadline.classSessionId === id),
		readingOf,
		retryReading: retry,
		updateSchedule,
	} as const;
}
