import { accountRouter } from "../routers/account.js";
import { authRouter } from "../routers/auth.js";
import { classRouter } from "../routers/class.js";
import { foldersRouter } from "../routers/folders.js";
import { healthRouter } from "../routers/health.js";
import { materialsRouter } from "../routers/materials.js";
import { notesRouter } from "../routers/notes.js";
import { quizRouter } from "../routers/quiz.js";
import { rankingRouter } from "../routers/ranking.js";
import { reviewRouter } from "../routers/review.js";
import { trashRouter } from "../routers/trash.js";
import { router } from "./index.js";

export const appRouter = router({
	health: healthRouter,
	class: classRouter,
	auth: authRouter,
	account: accountRouter,
	notes: notesRouter,
	folders: foldersRouter,
	trash: trashRouter,
	materials: materialsRouter,
	quiz: quizRouter,
	review: reviewRouter,
	ranking: rankingRouter,
});

export type AppRouter = typeof appRouter;
