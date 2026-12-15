// Dados de exemplo só para testes. O app nunca deve importar este arquivo.
import type { ReviewItem } from "@/features/revisar/revisar.model";

export const dueItem: ReviewItem = {
	classSessionId: "bd",
	subject: "Banco de Dados",
	status: "due",
	dueInDays: -2,
	last: {
		correct: 3,
		total: 5,
		daysAgo: 3,
		topicsToReview: ["Normalização", "Transações"],
	},
};

export const newItem = (id: string, subject: string): ReviewItem => ({
	classSessionId: id,
	subject,
	status: "new",
	dueInDays: null,
	last: null,
});

export const scheduledItem: ReviewItem = {
	classSessionId: "calc",
	subject: "Cálculo",
	status: "scheduled",
	dueInDays: 3,
	last: { correct: 5, total: 5, daysAgo: 0, topicsToReview: [] },
};
