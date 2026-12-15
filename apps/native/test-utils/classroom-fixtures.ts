// Dados de exemplo só para testes. O app nunca deve importar este arquivo.
import type { AulaDetalhesData } from "@/features/aula-detalhes/aulaDetalhes.model";
import type { ClassSession } from "@/features/aulas/aulas.model";
import type { NotificationItem } from "@/features/notificacoes/notificacoes.model";

export const SAMPLE_SESSIONS: ClassSession[] = [
	{
		id: "aula-eng-soft-04",
		semester: "2026.2",
		startTime: "08:00",
		endTime: "09:30",
		subject: "Engenharia de Software",
		professor: "Prof. Ana Silva",
		room: "Sala 302 · BL-A-302",
	},
	{
		id: "class-bd2",
		semester: "2026.2",
		startTime: "10:00",
		endTime: "11:30",
		subject: "Banco de Dados II",
		professor: "Prof. Carlos Melo",
		room: "Sala 415 · BL-B-415",
	},
	{
		id: "class-redes",
		semester: "2026.2",
		startTime: "13:00",
		endTime: "14:30",
		subject: "Redes de Computadores",
		professor: "Prof. Maria Santos",
		room: "Lab 201 · BL-C-201",
	},
	{
		id: "class-ia",
		semester: "2026.2",
		startTime: "15:00",
		endTime: "16:30",
		subject: "Inteligência Artificial",
		professor: "Prof. João Lima",
		room: "Sala 108 · BL-A-108",
	},
	{
		id: "class-projeto",
		semester: "2026.2",
		startTime: "17:00",
		endTime: "18:30",
		subject: "Projeto Integrador",
		professor: "Prof. Renata Costa",
		room: "Sala 510 · BL-D-510",
	},
	{
		id: "class-ed-2026-1",
		semester: "2026.1",
		startTime: "08:00",
		endTime: "09:30",
		subject: "Estrutura de Dados",
		professor: "Prof. Marcos Oliveira",
		room: "Sala 204 · BL-A-204",
	},
	{
		id: "class-arq-comp-2026-1",
		semester: "2026.1",
		startTime: "10:00",
		endTime: "11:30",
		subject: "Arquitetura de Computadores",
		professor: "Prof. Roberto Mendes",
		room: "Lab 102 · BL-B-102",
	},
];

export const SAMPLE_DETAILS: AulaDetalhesData = {
	id: "aula-eng-soft-04",
	subject: "Engenharia de Software",
	professor: "Prof. Ana Silva",
	schedule: "08:00 - 09:30",
	room: "Sala 302 · Bloco A",
	topics: ["SOLID", "Microsserviços", "Circuit Breaker"],
	files: [
		{
			id: "f1",
			name: "Slides - Aula 04.pdf",
			materialType: "pdf",
			fileUrl: "https://classroom.google.com/c/ucsal-eng-sw/m/slides-aula-04",
		},
		{
			id: "f2",
			name: "Lista de Exercícios.xlsx",
			materialType: "xlsx",
			fileUrl: "https://classroom.google.com/c/ucsal-eng-sw/a/lista-exercicios",
		},
		{
			id: "f3",
			name: "Gravação da Aula.mp4",
			materialType: "video",
			fileUrl: "https://classroom.google.com/c/ucsal-eng-sw/m/gravacao-aula-04",
		},
		{
			id: "f4",
			name: "Repositório do Projeto",
			materialType: "link",
			fileUrl: "https://github.com/ucsal",
		},
	],
};

export const SAMPLE_NOTIFICATIONS: NotificationItem[] = [
	{
		id: "n1",
		iconName: "graduation-cap",
		iconTone: "accent",
		title: "Novo aviso no Classroom",
		description: "Prof. Ana Silva publicou aviso sobre a entrega da Sprint 2",
		timeAgo: "agora",
		read: false,
	},
	{
		id: "n2",
		iconName: "sparkles",
		iconTone: "accent",
		title: "Insight pronto",
		description: "IA analisou os slides de Eng. de Software",
		timeAgo: "10 min",
		read: false,
	},
	{
		id: "n3",
		iconName: "triangle-alert",
		iconTone: "warning",
		title: "Nova atividade no Classroom",
		description:
			"Lista Prática de Normalização 3FN postada em Banco de Dados II",
		timeAgo: "1h",
		read: true,
	},
	{
		id: "n4",
		iconName: "graduation-cap",
		iconTone: "accent",
		title: "Novo material",
		description: "Prof. Ana Silva enviou Slides - Aula 04.pdf",
		timeAgo: "2h",
		read: true,
	},
	{
		id: "n5",
		iconName: "gauge",
		iconTone: "danger",
		title: "Aula marcada como difícil",
		description: "Banco de Dados II recebeu novas avaliações",
		timeAgo: "1d",
		read: true,
	},
];
