export type QuizResultTopic = {
	questionId: string;
	label: string;
	/** "chute" = acertou, mas avisou que chutou. */
	outcome: "sabia" | "chute" | "rever";
	/** Documento de onde a pergunta saiu. */
	source?: string;
};
