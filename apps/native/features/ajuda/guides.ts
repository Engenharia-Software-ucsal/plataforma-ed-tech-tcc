import type { IconName } from "@/features/ajuda/guide-icons";

export type GuideTip = { icon: IconName; title: string; text: string };
export type Guide = {
	/** Nome da tela, como aparece para o aluno. */
	screen: string;
	/** Para que a tela serve, em uma frase. */
	purpose: string;
	tips: readonly GuideTip[];
	/** Abre sozinha no primeiro acesso. As outras só abrem pelo "?" ou por Você. */
	firstAccess: boolean;
};

/** A ordem é a da lista em "Como usar o app". */
export const GUIDES = {
	hoje: {
		screen: "Hoje",
		purpose: "Mostra por onde começar a estudar agora.",
		firstAccess: true,
		tips: [
			{
				icon: "gauge",
				title: "Diga como está sua energia",
				text: "Com pouca energia, o app sugere menos quizzes. Um já conta.",
			},
			{
				icon: "play",
				title: "Comece pelo quiz em destaque",
				text: "É o que mais vale rever hoje. Os outros podem esperar.",
			},
			{
				icon: "bell",
				title: "Avisos e perfil ficam no topo",
				text: "O sino abre os avisos das aulas. O círculo abre seus ajustes.",
			},
		],
	},
	aulas: {
		screen: "Aulas",
		purpose: "Reúne as turmas do seu Classroom.",
		firstAccess: true,
		tips: [
			{
				icon: "book",
				title: "Toque em uma aula",
				text: "Lá dentro ficam o quiz, os materiais e as entregas.",
			},
			{
				icon: "refresh",
				title: "Atualizar busca novidades",
				text: "Use quando o professor publicar algo que ainda não aparece aqui.",
			},
			{
				icon: "clock",
				title: "Informe os dias da aula",
				text: "É em “Editar horário”, dentro da aula. Assim a próxima aparece primeiro.",
			},
		],
	},
	aula: {
		screen: "Dentro de uma aula",
		purpose: "Tudo de uma matéria em um lugar só.",
		firstAccess: true,
		tips: [
			{
				icon: "brain",
				title: "Fazer quiz",
				text: "Escolha 3, 5 ou 10 perguntas. Elas saem só dos documentos, nunca dos avisos.",
			},
			{
				icon: "pen",
				title: "Escrever uma nota",
				text: "Escreva antes de rever o material. Lembrar sozinho ajuda a fixar.",
			},
			{
				icon: "file",
				title: "Leitura dos documentos",
				text: "Mostra quais arquivos já foram lidos, quais estão na fila e quais não deram certo.",
			},
		],
	},
	materiais: {
		screen: "Materiais",
		purpose: "O que o professor publicou no Classroom.",
		firstAccess: true,
		tips: [
			{
				icon: "link",
				title: "Toque no nome para abrir",
				text: "O material abre fora do app.",
			},
			{
				icon: "brain",
				title: "O botão Quiz é de um arquivo só",
				text: "Bom para estudar um documento por vez.",
			},
		],
	},
	documentos: {
		screen: "Leitura dos documentos",
		purpose: "Mostra o que o app conseguiu ler para montar os quizzes.",
		firstAccess: false,
		tips: [
			{
				icon: "check",
				title: "Prontos para quiz",
				text: "O texto foi lido e já pode virar pergunta.",
			},
			{
				icon: "clock",
				title: "Lendo ou na fila",
				text: "Não precisa esperar com a tela aberta. A leitura continua sozinha.",
			},
			{
				icon: "refresh",
				title: "Não deu para ler",
				text: "O motivo aparece embaixo do nome, e você pode tentar de novo.",
			},
		],
	},
	revisar: {
		screen: "Revisar",
		purpose: "Diz quando vale voltar a cada aula.",
		firstAccess: true,
		tips: [
			{
				icon: "rotate",
				title: "As aulas voltam sozinhas",
				text: "Depois de cada quiz, o app marca quando vale rever aquela aula.",
			},
			{
				icon: "check",
				title: "“Já em dia” não precisa de nada",
				text: "Ali você só vê quando cada aula volta.",
			},
		],
	},
	quiz: {
		screen: "Quiz",
		purpose: "Serve para lembrar, não para dar nota.",
		firstAccess: true,
		tips: [
			{
				icon: "brain",
				title: "Tente lembrar antes de ver",
				text: "Puxar da memória ajuda mais a fixar do que reler.",
			},
			{
				icon: "gauge",
				title: "Diga quanta certeza tem",
				text: "Não muda seus acertos. Ajuda a achar o que parece sabido e ainda não está.",
			},
			{
				icon: "sparkles",
				title: "O quiz acompanha você",
				text: "Ele fica mais difícil quando você acerta e mais leve quando erra. “Desafio” marca as difíceis.",
			},
			{
				icon: "bulb",
				title: "Travou? Veja a resposta",
				text: "Você vê o porquê e o documento de onde a pergunta saiu.",
			},
			{
				icon: "pen",
				title: "Explique com suas palavras",
				text: "A IA diz o que ficou bom e o que faltou. Quem escreve é você.",
			},
		],
	},
	notas: {
		screen: "Notas",
		purpose: "Seu caderno, com pastas e busca.",
		firstAccess: true,
		tips: [
			{
				icon: "plus",
				title: "Crie notas e pastas",
				text: "Uma ideia por nota é mais fácil de reler e de ligar a outras.",
			},
			{
				icon: "more",
				title: "Três pontinhos",
				text: "Servem para mover, mudar a ordem, renomear a pasta ou mandar para a lixeira.",
			},
			{
				icon: "search",
				title: "Busca e tags",
				text: "A busca olha o título e o texto. As tags filtram por assunto.",
			},
			{
				icon: "trash",
				title: "Apagou sem querer?",
				text: "A lixeira, no topo, guarda tudo por 30 dias.",
			},
		],
	},
	nota: {
		screen: "Dentro de uma nota",
		purpose: "Para escrever com suas palavras e ligar ideias.",
		firstAccess: true,
		tips: [
			{
				icon: "pencil",
				title: "Editar e Visualizar",
				text: "Em Editar você escreve, e o app salva sozinho. Em Visualizar você lê o resultado.",
			},
			{
				icon: "list",
				title: "Botões acima do texto",
				text: "Negrito, título, lista e tarefa. Selecione um trecho e toque no botão.",
			},
			{
				icon: "brackets",
				title: "Ligue uma nota a outra",
				text: "Escreva [[ e o título da outra nota. Se ela não existir, toque no link para criar.",
			},
			{
				icon: "sparkles",
				title: "Sugerir conexões",
				text: "A IA aponta notas parecidas, e você escreve por que elas se ligam.",
			},
		],
	},
	perfil: {
		screen: "Você",
		purpose: "Seus ajustes e seus dados.",
		firstAccess: false,
		tips: [
			{
				icon: "brain",
				title: "Meu jeito de aprender",
				text: "Liga apoios como ouvir o texto, botões maiores e um passo por vez.",
			},
			{
				icon: "bell",
				title: "Avisos no celular",
				text: "Você escolhe quais lembretes quer receber.",
			},
			{
				icon: "shield",
				title: "Controle de dados",
				text: "Veja, baixe ou apague o que o app guarda sobre você.",
			},
		],
	},
} as const satisfies Record<string, Guide>;

export type GuideId = keyof typeof GUIDES;
export const GUIDE_IDS = Object.keys(GUIDES) as GuideId[];

/** O guia inteiro em texto corrido, para ouvir. */
export function guideToSpeech(id: GuideId): string {
	const guide: Guide = GUIDES[id];
	return [
		`${guide.screen}. ${guide.purpose}`,
		...guide.tips.map((tip) => `${tip.title}. ${tip.text}`),
	].join("\n");
}
