import type { LearningPreferences } from "@/state/learning";
import type { Condition, Support } from "@/state/learning-profile";

export const ANSWERS: {
	value: NonNullable<LearningPreferences["neurodivergent"]>;
	label: string;
}[] = [
	{ value: "sim", label: "Sim" },
	{ value: "nao", label: "Não" },
	{ value: "prefiro-nao-dizer", label: "Prefiro não dizer" },
];

export const CONDITION_TEXT: Record<
	Condition,
	{ title: string; description: string }
> = {
	tdah: {
		title: "TDAH",
		description: "Menos coisas na tela e uma decisão por vez.",
	},
	autismo: {
		title: "Autismo",
		description:
			"Você sabe antes o que vai acontecer e o que cada opção quer dizer.",
	},
	dislexia: {
		title: "Dislexia",
		description: "Texto mais espaçado, com opção de ouvir.",
	},
	discalculia: {
		title: "Discalculia",
		description: "Um espaço para escrever as contas, sem guardar de cabeça.",
	},
	dispraxia: {
		title: "Dispraxia (TDC)",
		description: "Botões maiores e mais separados.",
	},
	outra: {
		title: "Outra, ou ainda investigando",
		description: "Nada muda sozinho. Você escolhe os apoios.",
	},
};

export const SUPPORT_TEXT: Record<
	Support,
	{ title: string; description: string }
> = {
	oneAtATime: {
		title: "Um quiz por vez",
		description:
			"Seu dia começa com uma sugestão só, e o quiz vem com 3 perguntas.",
	},
	previewFirst: {
		title: "Mostrar antes o que vai acontecer",
		description:
			"Antes do quiz, você vê quantas perguntas são e como funciona.",
	},
	stepByStep: {
		title: "Um passo por vez na pergunta",
		description: "Primeiro a resposta. Só depois aparece a certeza.",
	},
	gradual: {
		title: "Subir aos poucos, com dica",
		description:
			"O quiz vai do mais fácil ao mais difícil, e você pode pedir uma dica.",
	},
	fewerOptions: {
		title: "Três alternativas",
		description:
			"O quiz tira uma das alternativas erradas. Menos para ler e comparar.",
	},
	explainChoices: {
		title: "Explicar cada escolha",
		description:
			"Diz o que significa “Chutei”, “Acho que sim” e “Tenho certeza”.",
	},
	readAloud: {
		title: "Ouvir os textos",
		description: "Botão para ouvir a pergunta, o porquê e as suas notas.",
	},
	comfortableReading: {
		title: "Leitura confortável",
		description: "Letra maior e mais espaço no quiz e nas suas notas.",
	},
	collapseLongText: {
		title: "Recolher textos longos",
		description: "O trecho do material no quiz só abre se você tocar.",
	},
	scratchpad: {
		title: "Rascunho na pergunta",
		description: "Um espaço para escrever contas e passos.",
	},
	easyTouch: {
		title: "Botões maiores",
		description: "As respostas do quiz ficam maiores e mais separadas.",
	},
	reduceMotion: {
		title: "Reduzir movimento",
		description: "Tira a animação do fim do quiz.",
	},
};
