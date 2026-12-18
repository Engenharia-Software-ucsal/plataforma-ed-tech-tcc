import type { EnergyLevel } from "@/state/review";

/** Quantos quizzes sugerir conforme a energia que o aluno diz ter. */
export const ENERGY_QUIZZES: Record<EnergyLevel, number> = {
	Baixa: 1,
	Média: 2,
	Alta: 3,
};

export const ENERGY_LEVELS = Object.keys(ENERGY_QUIZZES) as EnergyLevel[];
