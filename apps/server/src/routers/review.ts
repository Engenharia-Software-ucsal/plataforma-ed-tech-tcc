import { hasEmbeddingConfig } from "../services/ingestion/embedding-factory.js";
import { getReviewOverview } from "../services/review.service.js";
import { protectedProcedure, router } from "../trpc/index.js";

export const reviewRouter = router({
	/** Alimenta as telas Hoje e Revisar. Só lê; nada é gravado. */
	overview: protectedProcedure.query(({ ctx }) =>
		getReviewOverview(ctx.db, ctx.user.id, {
			// Com leitura de PDFs ligada, o quiz só sai de aulas com algum PDF já lido.
			requireReadPdf: hasEmbeddingConfig(),
		}),
	),
});
