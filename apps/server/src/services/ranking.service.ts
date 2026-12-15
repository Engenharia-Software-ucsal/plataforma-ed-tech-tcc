import { and, eq, gte, inArray } from "drizzle-orm";
import {
	classEnrollments,
	quizAttempts,
	quizzes,
	rankingPreferences,
	users,
} from "../db/schema/index.js";
import { dayNumber, startOfDay } from "../utils/school-day.js";

export type RankingVisibility = "hidden" | "nickname" | "name";

/** Passar disso num dia não soma: o ranking premia voltar, não fazer maratona. */
const MAX_PER_DAY = 3;

const ANIMALS = [
	"Arara",
	"Boto",
	"Capivara",
	"Coruja",
	"Garça",
	"Jabuti",
	"Lontra",
	"Onça",
	"Quati",
	"Raposa",
	"Tamanduá",
	"Tucano",
];

export function drawNickname(random: () => number = Math.random): string {
	const animal = ANIMALS[Math.floor(random() * ANIMALS.length)];
	return `${animal} ${Math.floor(random() * 99) + 1}`;
}

export async function getRankingPreference(db: any, userId: string) {
	const [row] = await db
		.select()
		.from(rankingPreferences)
		.where(eq(rankingPreferences.userId, userId));
	return {
		visibility: (row?.visibility ?? "hidden") as RankingVisibility,
		nickname: (row?.nickname ?? null) as string | null,
	};
}

export async function setRankingPreference(
	db: any,
	userId: string,
	visibility: RankingVisibility,
	options: { newNickname?: boolean } = {},
) {
	const current = await getRankingPreference(db, userId);
	const nickname =
		options.newNickname || !current.nickname
			? drawNickname()
			: current.nickname;
	const values = { visibility, nickname, updatedAt: new Date() };
	await db
		.insert(rankingPreferences)
		.values({ userId, ...values })
		.onConflictDoUpdate({ target: rankingPreferences.userId, set: values });
	return { visibility, nickname };
}

export type RankingRow = { label: string; quizzes: number; isMe: boolean };

/**
 * Quizzes diferentes terminados nesta semana (de segunda a domingo) em uma aula.
 * Só entra quem escolheu aparecer; nota, acertos e tempo nunca saem daqui.
 */
export async function getClassRanking(
	db: any,
	classSessionId: string,
	userId: string,
	now = new Date(),
): Promise<RankingRow[]> {
	const today = dayNumber(now);
	// O dia 0 (01/01/1970) foi uma quinta: somar 3 põe a segunda no zero.
	const monday = today - ((today + 3) % 7);

	const people: Array<{
		userId: string;
		name: string;
		visibility: RankingVisibility;
		nickname: string;
	}> = await db
		.select({
			userId: users.id,
			name: users.name,
			visibility: rankingPreferences.visibility,
			nickname: rankingPreferences.nickname,
		})
		.from(classEnrollments)
		.innerJoin(users, eq(classEnrollments.userId, users.id))
		.innerJoin(rankingPreferences, eq(rankingPreferences.userId, users.id))
		.where(
			and(
				eq(classEnrollments.classSessionId, classSessionId),
				inArray(rankingPreferences.visibility, ["nickname", "name"]),
			),
		);
	if (people.length === 0) return [];

	const attempts: Array<{ userId: string; quizId: string; createdAt: Date }> =
		await db
			.select({
				userId: quizAttempts.userId,
				quizId: quizAttempts.quizId,
				createdAt: quizAttempts.createdAt,
			})
			.from(quizAttempts)
			.innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
			.where(
				and(
					eq(quizzes.classSessionId, classSessionId),
					gte(quizAttempts.createdAt, startOfDay(monday)),
					inArray(
						quizAttempts.userId,
						people.map((p) => p.userId),
					),
				),
			)
			.orderBy(quizAttempts.createdAt);

	const countFor = (id: string) => {
		const counted = new Set<string>();
		const perDay = new Map<number, number>();
		for (const attempt of attempts) {
			if (attempt.userId !== id || counted.has(attempt.quizId)) continue;
			counted.add(attempt.quizId);
			const day = dayNumber(attempt.createdAt);
			perDay.set(day, (perDay.get(day) ?? 0) + 1);
		}
		return [...perDay.values()].reduce(
			(sum, count) => sum + Math.min(count, MAX_PER_DAY),
			0,
		);
	};

	return people
		.map((person) => ({
			label: person.visibility === "name" ? person.name : person.nickname,
			quizzes: countFor(person.userId),
			isMe: person.userId === userId,
		}))
		.filter((row) => row.quizzes > 0 || row.isMe)
		.sort(
			(a, b) =>
				b.quizzes - a.quizzes || a.label.localeCompare(b.label, "pt-BR"),
		);
}
