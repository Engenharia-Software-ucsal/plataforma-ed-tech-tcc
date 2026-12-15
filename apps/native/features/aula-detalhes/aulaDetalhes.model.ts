export type ClassroomFile = {
	id: string;
	name: string;
	/** Liga a atividade ao prazo dela, que vem do Classroom a cada sincronização. */
	googleMaterialId?: string;
	fileUrl?: string;
	/** "pdf" (qualquer arquivo sem outro tipo), "xlsx", "video", "link" ou "assignment". */
	materialType?: string;
};

export type AulaDetalhesData = {
	id: string;
	subject: string;
	professor: string;
	schedule: string;
	weekdays?: number[];
	room: string;
	topics: string[];
	files: ClassroomFile[];
};
