import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { courseMaterials } from "../db/schema/index.js";
import { assertEnrolled } from "../services/class-enrollment.service.js";
import { startBackgroundIngestion } from "../services/ingestion/background.js";
import { ingestionReason } from "../services/ingestion/ports.js";
import { protectedProcedure, router } from "../trpc/index.js";
import { createRateLimiter } from "../utils/rate-limit.js";

const ingestionLimiter = createRateLimiter({
	maxRequests: 5,
	windowMs: 60_000,
});

const classInput = z.object({ classSessionId: z.string().uuid() });

export const materialsRouter = router({
	listByClass: protectedProcedure
		.input(classInput)
		.query(async ({ ctx, input }) => {
			await assertEnrolled(ctx, input.classSessionId);
			const rows = await ctx.db
				.select()
				.from(courseMaterials)
				.where(eq(courseMaterials.classSessionId, input.classSessionId));
			return rows.map(({ ingestionError: _omit, ...material }) => material);
		}),

	/** Andamento da leitura dos PDFs da aula, com um motivo curto (nunca a mensagem interna de erro). */
	ingestionStatus: protectedProcedure
		.input(classInput)
		.query(async ({ ctx, input }) => {
			await assertEnrolled(ctx, input.classSessionId);
			const materials = await ctx.db
				.select()
				.from(courseMaterials)
				.where(eq(courseMaterials.classSessionId, input.classSessionId));

			const pdfs = materials.filter((m: any) => m.materialType === "pdf");
			const counts: Record<string, number> = {};
			for (const m of pdfs)
				counts[m.ingestionStatus] = (counts[m.ingestionStatus] ?? 0) + 1;

			return {
				totalPdfs: pdfs.length,
				counts,
				materials: pdfs.map((m: any) => ({
					id: m.id,
					title: m.title,
					status: m.ingestionStatus,
					reason: ingestionReason(m.ingestionStatus, m.ingestionError),
				})),
			};
		}),

	/** Reprocessa os PDFs da aula que falharam ou ficaram presos. */
	startIngestion: protectedProcedure
		.input(classInput)
		.mutation(async ({ ctx, input }) => {
			if (!ingestionLimiter.check(ctx.user.id)) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: "Muitas tentativas de reprocessamento. Aguarde um minuto.",
				});
			}
			await assertEnrolled(ctx, input.classSessionId);
			const started = startBackgroundIngestion({
				db: ctx.db,
				userId: ctx.user.id,
				refreshToken: ctx.user.googleRefreshToken,
				classSessionIds: [input.classSessionId],
				retry: true,
				log: ctx.req.log,
			});
			return { started };
		}),
});
