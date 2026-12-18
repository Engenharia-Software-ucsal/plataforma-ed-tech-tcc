export type ClassSession = {
	id: string;
	semester?: string;
	startTime: string;
	endTime: string;
	/** 0 (domingo) a 6 (sábado). Vazio ou ausente = ainda não informado. */
	weekdays?: number[];
	subject: string;
	professor: string;
	room: string;
};
