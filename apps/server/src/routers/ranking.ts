import { z } from "zod";
import { assertEnrolled } from "../services/class-enrollment.service.js";
import {
	getClassRanking,
	getRankingPreference,
	setRankingPreference,
} from "../services/ranking.service.js";
import { protectedProcedure, router } from "../trpc/index.js";

export const rankingRouter = router({
	preference: protectedProcedure.query(({ ctx }) =>
		getRankingPreference(ctx.db, ctx.user.id),
	),

	setPreference: protectedProcedure
		.input(
			z.object({
				visibility: z.enum(["hidden", "nickname", "name"]),
				/** Sorteia outro apelido. */
				newNickname: z.boolean().optional(),
			}),
		)
		.mutation(({ ctx, input }) =>
			setRankingPreference(ctx.db, ctx.user.id, input.visibility, {
				newNickname: input.newNickname,
			}),
		),

	byClass: protectedProcedure
		.input(z.object({ classSessionId: z.string().uuid() }))
		.query(async ({ ctx, input }) => {
			await assertEnrolled(ctx, input.classSessionId);
			return getClassRanking(ctx.db, input.classSessionId, ctx.user.id);
		}),
});
