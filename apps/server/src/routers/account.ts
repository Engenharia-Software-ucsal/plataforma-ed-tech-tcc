import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
	deleteQuizAnswers,
	exportPersonalData,
} from "../services/personal-data.service.js";
import { protectedProcedure, router } from "../trpc/index.js";
import { createRateLimiter } from "../utils/rate-limit.js";

const exportLimiter = createRateLimiter({ maxRequests: 5, windowMs: 60_000 });

export const accountRouter = router({
	/** Cópia dos dados do aluno (LGPD, Art. 18). */
	exportData: protectedProcedure.query(({ ctx }) => {
		if (!exportLimiter.check(ctx.user.id)) {
			throw new TRPCError({
				code: "TOO_MANY_REQUESTS",
				message: "Espere um minuto para baixar de novo.",
			});
		}
		return exportPersonalData(ctx.db, ctx.user.id);
	}),

	/** Sem `classSessionId`, apaga as respostas de todas as aulas. */
	deleteQuizAnswers: protectedProcedure
		.input(
			z.object({
				classSessionId: z.string().uuid().optional(),
				confirm: z.literal(true),
			}),
		)
		.mutation(async ({ ctx, input }) => ({
			deleted: await deleteQuizAnswers(
				ctx.db,
				ctx.user.id,
				input.classSessionId,
			),
		})),
});
