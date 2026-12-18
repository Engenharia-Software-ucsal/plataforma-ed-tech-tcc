/** Condições que o aluno pode marcar em "Meu jeito de aprender". */
export const CONDITIONS = [
	"tdah",
	"autismo",
	"dislexia",
	"discalculia",
	"dispraxia",
	"outra",
] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Cada apoio muda uma coisa concreta no app. Qualquer aluno pode ligar ou desligar. */
export const SUPPORTS = [
	"oneAtATime",
	"previewFirst",
	"stepByStep",
	"gradual",
	"fewerOptions",
	"explainChoices",
	"readAloud",
	"comfortableReading",
	"collapseLongText",
	"scratchpad",
	"easyTouch",
	"reduceMotion",
] as const;
export type Support = (typeof SUPPORTS)[number];

export type Supports = Record<Support, boolean>;

/**
 * Ponto de partida de cada condição, não um rótulo: pessoas com o mesmo diagnóstico são
 * muito diferentes entre si, então tudo aqui pode ser desligado. Nenhuma condição baixa o
 * nível das perguntas: ele segue os acertos, igual para todos. O que muda é o caminho. As fontes de cada linha
 * estão em docs/neurodivergencia-base-cientifica.md.
 */
export const CONDITION_SUPPORTS: Record<Condition, readonly Support[]> = {
	tdah: [
		"oneAtATime",
		"stepByStep",
		"gradual",
		"fewerOptions",
		"collapseLongText",
	],
	autismo: ["previewFirst", "gradual", "explainChoices", "reduceMotion"],
	dislexia: ["readAloud", "comfortableReading", "fewerOptions"],
	discalculia: ["scratchpad", "stepByStep", "gradual", "previewFirst"],
	dispraxia: ["easyTouch", "oneAtATime"],
	// Sem saber qual é, o app não supõe nada: o aluno escolhe os apoios.
	outra: [],
};

/** O que as condições marcadas sugerem, somadas. Nenhuma condição = modo padrão. */
export function suggestedSupports(conditions: readonly Condition[]): Supports {
	const on = new Set(conditions.flatMap((c) => CONDITION_SUPPORTS[c] ?? []));
	return Object.fromEntries(SUPPORTS.map((s) => [s, on.has(s)])) as Supports;
}

/** O que vale de fato: a escolha manual do aluno ganha da sugestão. */
export function activeSupports(
	conditions: readonly Condition[],
	overrides: Partial<Supports>,
): Supports {
	return { ...suggestedSupports(conditions), ...overrides };
}

/** Guarda só o que difere da sugestão, para a escolha manual não virar uma cópia dela. */
export function overrideSupport(
	conditions: readonly Condition[],
	overrides: Partial<Supports>,
	support: Support,
	value: boolean,
): Partial<Supports> {
	const { [support]: _previous, ...rest } = overrides;
	return suggestedSupports(conditions)[support] === value
		? rest
		: { ...rest, [support]: value };
}
