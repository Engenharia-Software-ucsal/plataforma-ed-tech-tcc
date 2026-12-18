import type { ClassroomCourseSeed } from "./classroom.service.js";

export type Deadline = {
	id: string;
	classSessionId: string;
	title: string;
	url: string;
	dueAt: string;
	/** `null` quando o Classroom não informou: o app não pode afirmar que falta entregar. */
	submitted: boolean | null;
};

const MAX_DEADLINES = 30;

type GoogleDate = { year?: number; month?: number; day?: number };
type GoogleTime = { hours?: number; minutes?: number };

/** O Classroom manda data e hora separadas, em UTC, e omite os campos que valem zero. */
export function parseDueDate(
	date?: GoogleDate,
	time?: GoogleTime,
): string | undefined {
	if (!date?.year || !date.month || !date.day) return undefined;
	return new Date(
		Date.UTC(
			date.year,
			date.month - 1,
			date.day,
			time?.hours ?? 0,
			time?.minutes ?? 0,
		),
	).toISOString();
}

/**
 * Prazos que ainda não passaram, do mais próximo ao mais distante. Não vão para o banco: a
 * tabela de materiais é da turma inteira, e tanto a entrega quanto quem recebeu a atividade
 * mudam de aluno para aluno. Saem sempre do que o Classroom acabou de responder a ele.
 */
export function upcomingDeadlines(
	courses: Array<{ course: ClassroomCourseSeed; classSessionId: string }>,
	now: Date,
): Deadline[] {
	return courses
		.flatMap(({ course, classSessionId }) =>
			course.materials.flatMap((material) =>
				material.dueAt && new Date(material.dueAt) > now
					? [
							{
								id: material.googleMaterialId,
								classSessionId,
								title: material.title,
								url: material.fileUrl,
								dueAt: material.dueAt,
								submitted: material.submitted ?? null,
							},
						]
					: [],
			),
		)
		.sort((a, b) => a.dueAt.localeCompare(b.dueAt))
		.slice(0, MAX_DEADLINES);
}
