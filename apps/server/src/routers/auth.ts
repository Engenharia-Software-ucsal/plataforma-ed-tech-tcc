import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
	bearerToken,
	DELETE_CONFIRMATION,
	deleteAccount,
	endSession,
} from "../services/account.service.js";
import {
	authenticateWithGoogle,
	revokeGoogleToken,
	toSafeUser,
} from "../services/auth.service.js";
import { protectedProcedure, publicProcedure, router } from "../trpc/index.js";
import { createRateLimiter } from "../utils/rate-limit.js";

const loginLimiter = createRateLimiter({ maxRequests: 60, windowMs: 60_000 });

export const authRouter = router({
	me: publicProcedure.query(({ ctx }) =>
		ctx.user ? toSafeUser(ctx.user) : null,
	),

	/** Encerra a sessão deste aparelho. Pública para limpar também sessões já expiradas. */
	logout: publicProcedure.mutation(async ({ ctx }) => {
		const token = bearerToken(ctx.req.headers?.authorization);
		if (token) await endSession(ctx.db, token);
		return { ok: true as const };
	}),

	/** Apaga a conta e os dados vinculados a ela. Exige a palavra de confirmação. */
	deleteAccount: protectedProcedure
		.input(z.object({ confirmation: z.literal(DELETE_CONFIRMATION) }))
		.mutation(async ({ ctx }) => {
			await deleteAccount(ctx.db, ctx.user, revokeGoogleToken);
			return { deleted: true as const };
		}),

	loginWithGoogle: publicProcedure
		.input(
			z.object({
				serverAuthCode: z.string().min(1).max(4096),
				idToken: z.string().min(1).max(8192).optional(),
			}),
		)
		.mutation(async ({ ctx, input }) => {
			// Por IP, e com folga: a turma inteira pode sair pelo mesmo Wi-Fi da faculdade.
			if (!loginLimiter.check(ctx.req.ip ?? "desconhecido")) {
				throw new TRPCError({
					code: "TOO_MANY_REQUESTS",
					message: "Muitas tentativas de login. Aguarde um minuto.",
				});
			}
			try {
				return await authenticateWithGoogle(
					input.serverAuthCode,
					input.idToken,
				);
			} catch (err: unknown) {
				if (err instanceof Error && err.message === "UNAUTHORIZED_DOMAIN") {
					throw new TRPCError({
						code: "FORBIDDEN",
						message: "Use seu e-mail @ucsal.edu.br",
					});
				}
				console.error(
					"[auth.loginWithGoogle]",
					err instanceof Error ? err.message : "Unknown authentication error",
				);
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "Falha na autenticação",
				});
			}
		}),
});
