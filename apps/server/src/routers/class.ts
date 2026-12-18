import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { classSessions, courseMaterials } from "../db/schema/index.js";
import {
	assertEnrolled,
	isUserEnrolled,
	listClassesForUser,
	listMaterialsForClasses,
} from "../services/class-enrollment.service.js";
import { syncClassroomForUser } from "../services/classroom.service.js";
import { startBackgroundIngestion } from "../services/ingestion/background.js";
import { protectedProcedure, router } from "../trpc/index.js";
import { formatTimeAgo } from "../utils/time-ago.js";

const clockTime = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/);

/** Aulas do aluno com os materiais, como estão guardadas no banco. */
async function savedCourses(db: any, userId: string) {
	const sessions = await listClassesForUser(db, userId);
	const materials = await listMaterialsForClasses(
		db,
		sessions.map((s) => s.id),
	);
	return sessions.map((session) => ({
		...session,
		materials: materials.filter((m) => m.classSessionId === session.id),
	}));
}

export const classRouter = router({
	/** O que já foi sincronizado antes: aparece na hora e vale quando o Classroom falha. */
	saved: protectedProcedure.query(({ ctx }) =>
		savedCourses(ctx.db, ctx.user.id),
	),

	list: protectedProcedure
		.input(z.object({ semester: z.string().max(16).optional() }).optional())
		.query(({ ctx, input }) =>
			listClassesForUser(ctx.db, ctx.user.id, input?.semester),
		),

	byId: protectedProcedure
		.input(z.object({ id: z.string().min(1).max(128) }))
		.query(async ({ ctx, input }) => {
			const enrolled = await isUserEnrolled(ctx.db, ctx.user.id, input.id);
			const [session] = enrolled
				? await ctx.db
						.select()
						.from(classSessions)
						.where(eq(classSessions.id, input.id))
				: [];
			if (!session) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Class session not found",
				});
			}

			const rawMaterials = await ctx.db
				.select()
				.from(courseMaterials)
				.where(eq(courseMaterials.classSessionId, session.id));
			const materials = rawMaterials.map(
				({ ingestionError: _omit, ...material }) => material,
			);

			return {
				...session,
				materials,
			};
		}),

	syncFromClassroom: protectedProcedure.mutation(async ({ ctx }) => {
		const syncResult = await syncClassroomForUser({
			db: ctx.db,
			userId: ctx.user.id,
			refreshToken: ctx.user.googleRefreshToken ?? null,
		});
		const courses = await savedCourses(ctx.db, ctx.user.id);

		startBackgroundIngestion({
			db: ctx.db,
			userId: ctx.user.id,
			refreshToken: ctx.user.googleRefreshToken,
			classSessionIds: courses.map((c) => c.id),
			log: ctx.req.log,
		});

		return {
			...syncResult,
			courses,
		};
	}),

	updateSchedule: protectedProcedure
		.input(
			z.object({
				id: z.string().min(1).max(128),
				startTime: clockTime,
				endTime: clockTime,
				room: z.string().trim().min(1).max(120),
				/** 0 (domingo) a 6 (sábado). Ausente = mantém os dias atuais. */
				weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			await assertEnrolled(ctx, input.id);
			const [updated] = await ctx.db
				.update(classSessions)
				.set({
					startTime: input.startTime,
					endTime: input.endTime,
					room: input.room,
					...(input.weekdays
						? { weekdays: [...new Set(input.weekdays)].sort((a, b) => a - b) }
						: {}),
					updatedAt: new Date(),
				})
				.where(eq(classSessions.id, input.id))
				.returning();

			if (!updated) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Class session not found",
				});
			}

			return updated;
		}),

	notifications: protectedProcedure.query(async ({ ctx }) => {
		const sessions = await listClassesForUser(ctx.db, ctx.user.id);
		const materials = await listMaterialsForClasses(
			ctx.db,
			sessions.map((s) => s.id),
			{ withSummary: true },
		);

		const sessionMap = new Map(sessions.map((s) => [s.id, s]));

		// `createdAt` é quando o item chegou ao app; a data da postagem no Classroom ainda não é guardada.
		const newestFirst = [...materials].sort(
			(a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
		);
		const now = new Date();

		return newestFirst.map((mat) => {
			const timeAgo = formatTimeAgo(mat.createdAt, now);
			const session = sessionMap.get(mat.classSessionId);
			const subject = session?.subject ?? "Disciplina UCSAL";
			const professor = session?.professor ?? "Docente UCSAL";

			if (mat.materialType === "announcement") {
				return {
					id: mat.id,
					iconName: "graduation-cap" as const,
					iconTone: "accent" as const,
					title: mat.title,
					description:
						mat.summary ?? `${professor} publicou um aviso em ${subject}`,
					timeAgo,
					createdAt: mat.createdAt,
					read: false,
					materialType: mat.materialType,
					classSessionId: mat.classSessionId,
				};
			}

			if (mat.materialType === "assignment") {
				return {
					id: mat.id,
					iconName: "triangle-alert" as const,
					iconTone: "warning" as const,
					title: "Nova atividade no Classroom",
					description: `${subject}: ${mat.title}`,
					timeAgo,
					createdAt: mat.createdAt,
					read: false,
					materialType: mat.materialType,
					classSessionId: mat.classSessionId,
				};
			}

			return {
				id: mat.id,
				iconName: "sparkles" as const,
				iconTone: "accent" as const,
				title: "Novo material sincronizado",
				description: `${professor} enviou ${mat.title} (${subject})`,
				timeAgo,
				createdAt: mat.createdAt,
				read: false,
				materialType: mat.materialType,
				classSessionId: mat.classSessionId,
			};
		});
	}),
});
