import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { SettingsCard } from "@/components/molecules/SettingsList";
import { StateCard } from "@/components/molecules/StateCard";
import { type RankingPreference, type RankingRow, trpc } from "@/utils/trpc";

function quizCount(quizzes: number): string {
	return quizzes === 1 ? "1 quiz" : `${quizzes} quizzes`;
}

/** Ranking de uma turma. Recarrega quando muda a turma ou o jeito de o aluno aparecer. */
export function ClassRanking({
	classSessionId,
	preference,
}: {
	classSessionId: string;
	preference: RankingPreference;
}) {
	const [rows, setRows] = useState<RankingRow[] | null>(null);
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: preference e attempt só pedem nova busca
	useEffect(() => {
		let active = true;
		setRows(null);
		setFailed(false);
		trpc.ranking.byClass
			.query({ classSessionId })
			.then((result) => {
				if (active) setRows(result);
			})
			.catch(() => {
				if (active) setFailed(true);
			});
		return () => {
			active = false;
		};
	}, [classSessionId, preference, attempt]);

	if (failed) {
		return (
			<StateCard
				title="Não foi possível carregar"
				message="Verifique a conexão e tente de novo."
				actionLabel="Tentar de novo"
				onAction={() => setAttempt((n) => n + 1)}
			/>
		);
	}
	if (!rows) {
		return <ActivityIndicator colorClassName="accent-accent-primary" />;
	}
	if (rows.length === 0) {
		return (
			<StateCard
				title="Ninguém por aqui esta semana"
				message="Só aparece quem escolheu aparecer e terminou algum quiz desta aula."
			/>
		);
	}
	return (
		<SettingsCard>
			{rows.map((row, index) => (
				<View
					// biome-ignore lint/suspicious/noArrayIndexKey: nomes podem repetir e a lista vem pronta
					key={index}
					className={`min-h-12 flex-row items-center gap-3 px-4 py-3 ${
						row.isMe ? "bg-accent-light" : ""
					}`}
				>
					<AppText variant="body" tone="muted" className="w-6 text-[15px]">
						{index + 1}
					</AppText>
					<AppText
						variant="body"
						tone="primary"
						className={`flex-1 text-[15px] ${row.isMe ? "font-bold" : ""}`}
					>
						{row.label}
						{row.isMe ? " (você)" : ""}
					</AppText>
					<AppText variant="body" tone="secondary" className="text-[15px]">
						{quizCount(row.quizzes)}
					</AppText>
				</View>
			))}
		</SettingsCard>
	);
}
