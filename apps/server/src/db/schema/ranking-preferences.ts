import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.js";

export const rankingVisibilityEnum = pgEnum("ranking_visibility", [
	"hidden",
	"nickname",
	"name",
]);

/** Como o aluno aparece no ranking da turma. Sem linha aqui = não aparece. */
export const rankingPreferences = pgTable("ranking_preferences", {
	userId: uuid("user_id")
		.primaryKey()
		.references(() => users.id, { onDelete: "cascade" }),
	visibility: rankingVisibilityEnum("visibility").notNull().default("hidden"),
	// Sorteado pelo servidor: texto livre exigiria moderação.
	nickname: text("nickname").notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
});

export type RankingPreference = typeof rankingPreferences.$inferSelect;
