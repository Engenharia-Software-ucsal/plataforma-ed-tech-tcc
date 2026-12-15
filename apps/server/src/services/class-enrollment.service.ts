import { TRPCError } from "@trpc/server";
import { and, eq, getTableColumns, inArray } from "drizzle-orm";
import {
	classEnrollments,
	classSessions,
	courseMaterials,
} from "../db/schema/index.js";

/** Matricula o aluno nas aulas; repetir a chamada não duplica. */
export async function enrollUserInClasses(
	db: any,
	userId: string,
	classSessionIds: string[],
): Promise<void> {
	if (classSessionIds.length === 0) return;
	await db
		.insert(classEnrollments)
		.values(
			classSessionIds.map((classSessionId) => ({ userId, classSessionId })),
		)
		.onConflictDoNothing();
}

/**
 * Reconcilia as matrículas do aluno com o snapshot atual do Classroom (ACTIVE + ARCHIVED):
 * adiciona novas turmas e revoga vínculos de turmas das quais o aluno foi removido.
 */
export async function syncUserEnrollments(
	db: any,
	userId: string,
	activeAndArchivedClassIds: string[],
): Promise<void> {
	const currentIds = await listEnrolledClassIds(db, userId);
	const keepSet = new Set(activeAndArchivedClassIds);
	const staleIds = currentIds.filter((id) => !keepSet.has(id));

	if (staleIds.length > 0) {
		await db
			.delete(classEnrollments)
			.where(
				and(
					eq(classEnrollments.userId, userId),
					inArray(classEnrollments.classSessionId, staleIds),
				),
			);
	}

	await enrollUserInClasses(db, userId, activeAndArchivedClassIds);
}

async function listEnrolledClassIds(
	db: any,
	userId: string,
): Promise<string[]> {
	const rows: Array<typeof classEnrollments.$inferSelect> = await db
		.select()
		.from(classEnrollments)
		.where(eq(classEnrollments.userId, userId));
	return rows.map((row) => row.classSessionId);
}

/** Aulas em que o aluno está matriculado, opcionalmente de um semestre. */
export async function listClassesForUser(
	db: any,
	userId: string,
	semester?: string,
): Promise<Array<typeof classSessions.$inferSelect>> {
	const classIds = await listEnrolledClassIds(db, userId);
	if (classIds.length === 0) return [];

	const sessions: Array<typeof classSessions.$inferSelect> = await db
		.select()
		.from(classSessions)
		.where(inArray(classSessions.id, classIds))
		.orderBy(classSessions.startTime);

	return semester && semester !== "todos"
		? sessions.filter((session) => session.semester === semester)
		: sessions;
}

// O resumo é metade do volume e só Avisos mostra; o erro da leitura é interno.
const {
	summary: summaryColumn,
	ingestionError: _ingestionError,
	...listedColumns
} = getTableColumns(courseMaterials);
export type ListedMaterial = Omit<
	typeof courseMaterials.$inferSelect,
	"summary" | "ingestionError"
> & { summary?: string | null };

export async function listMaterialsForClasses(
	db: any,
	classSessionIds: string[],
	options: { withSummary?: boolean } = {},
): Promise<ListedMaterial[]> {
	if (classSessionIds.length === 0) return [];
	return db
		.select(
			options.withSummary
				? { ...listedColumns, summary: summaryColumn }
				: listedColumns,
		)
		.from(courseMaterials)
		.where(inArray(courseMaterials.classSessionId, classSessionIds));
}

export async function isUserEnrolled(
	db: any,
	userId: string,
	classSessionId: string,
): Promise<boolean> {
	const classIds = await listEnrolledClassIds(db, userId);
	return classIds.includes(classSessionId);
}

/** Responde "não encontrada" a quem não é da turma, para não revelar que a aula existe. */
export async function assertEnrolled(
	ctx: { db: any; user: { id: string } },
	classSessionId: string,
	message = "Class session not found",
): Promise<void> {
	if (!(await isUserEnrolled(ctx.db, ctx.user.id, classSessionId))) {
		throw new TRPCError({ code: "NOT_FOUND", message });
	}
}
