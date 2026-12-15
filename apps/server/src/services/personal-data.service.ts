import { and, eq, inArray } from "drizzle-orm";
import {
	classSessions,
	folders,
	notes,
	quizAttempts,
	quizzes,
	sessions,
	users,
} from "../db/schema/index.js";
import { listClassesForUser } from "./class-enrollment.service.js";
import { scoreAttempt } from "./quiz/generation.service.js";
import type { StoredAnswer, StoredQuizQuestion } from "./quiz/ports.js";
import { getRankingPreference } from "./ranking.service.js";

/**
 * Tudo o que o app guarda sobre o aluno, com nomes de campo em português porque quem lê é
 * ele. Segredos (token do Google, chave da sessão) não são dados do aluno e ficam de fora.
 */
export async function exportPersonalData(db: any, userId: string) {
	const [user] = await db.select().from(users).where(eq(users.id, userId));
	const classes = await listClassesForUser(db, userId);
	const ownFolders: Array<typeof folders.$inferSelect> = await db
		.select()
		.from(folders)
		.where(eq(folders.userId, userId));
	const ownNotes: Array<{
		note: typeof notes.$inferSelect;
		subject: string | null;
	}> = await db
		.select({ note: notes, subject: classSessions.subject })
		.from(notes)
		.leftJoin(classSessions, eq(notes.classSessionId, classSessions.id))
		.where(eq(notes.userId, userId));
	const attempts: Array<{
		attempt: typeof quizAttempts.$inferSelect;
		questions: StoredQuizQuestion[];
		subject: string;
	}> = await db
		.select({
			attempt: quizAttempts,
			questions: quizzes.questionsJson,
			subject: classSessions.subject,
		})
		.from(quizAttempts)
		.innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
		.innerJoin(classSessions, eq(quizzes.classSessionId, classSessions.id))
		.where(eq(quizAttempts.userId, userId))
		.orderBy(quizAttempts.createdAt);
	const ownSessions: Array<typeof sessions.$inferSelect> = await db
		.select()
		.from(sessions)
		.where(eq(sessions.userId, userId));
	const ranking = await getRankingPreference(db, userId);
	const folderName = new Map(ownFolders.map((f) => [f.id, f.name]));

	return {
		geradoEm: new Date().toISOString(),
		conta: {
			nome: user.name,
			email: user.email,
			foto: user.avatarUrl,
			criadaEm: user.createdAt,
			classroomConectado: user.googleRefreshToken !== null,
		},
		sessoes: ownSessions.map((s) => ({
			criadaEm: s.createdAt,
			expiraEm: s.expiresAt,
		})),
		ranking: { visibilidade: ranking.visibility, apelido: ranking.nickname },
		aulas: classes.map((c) => ({ materia: c.subject, semestre: c.semester })),
		pastas: ownFolders.map((f) => ({
			nome: f.name,
			dentroDe: f.parentId ? (folderName.get(f.parentId) ?? null) : null,
			naLixeira: f.deletedAt !== null,
		})),
		notas: ownNotes.map(({ note, subject }) => ({
			titulo: note.title,
			texto: note.content,
			tags: note.tags,
			materia: subject,
			pasta: note.folderId ? (folderName.get(note.folderId) ?? null) : null,
			criadaEm: note.createdAt,
			alteradaEm: note.updatedAt,
			naLixeira: note.deletedAt !== null,
		})),
		quizzes: attempts.map(({ attempt, questions, subject }) => {
			const answers = attempt.answersJson as StoredAnswer[];
			const byQuestion = new Map(answers.map((a) => [a.questionId, a]));
			const { results } = scoreAttempt(questions, answers);
			return {
				materia: subject,
				respondidoEm: attempt.createdAt,
				nota: Number(attempt.score),
				tempoEmSegundos: attempt.timeSpentSeconds,
				respostas: questions.map((question, index) => {
					const answer = byQuestion.get(question.id);
					return {
						assunto: question.topic,
						pergunta: question.text,
						suaResposta:
							question.options.find((o) => o.id === answer?.optionId)?.text ??
							null,
						acertou: results[index]?.correct ?? false,
						certeza: answer?.certainty ?? null,
					};
				}),
			};
		}),
	};
}

/**
 * Apaga as respostas do aluno, de uma aula ou de todas. As datas de revisão e o lugar no
 * ranking são calculados a partir delas, então somem junto. Os quizzes ficam: são da turma.
 */
export async function deleteQuizAnswers(
	db: any,
	userId: string,
	classSessionId?: string,
): Promise<number> {
	const own = eq(quizAttempts.userId, userId);
	const deleted = await db
		.delete(quizAttempts)
		.where(
			classSessionId
				? and(
						own,
						inArray(
							quizAttempts.quizId,
							db
								.select({ id: quizzes.id })
								.from(quizzes)
								.where(eq(quizzes.classSessionId, classSessionId)),
						),
					)
				: own,
		)
		.returning({ id: quizAttempts.id });
	return deleted.length;
}
