import { useAtom, useAtomValue } from "jotai";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { ChevronDown, ChevronUp } from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	LinkRow,
	RadioRow,
	SectionTitle,
	SettingsCard,
	SwitchRow,
} from "@/components/molecules/SettingsList";
import { StateCard } from "@/components/molecules/StateCard";
import { ClassRanking } from "@/features/ranking/ClassRanking";
import { currentClassSessionsAtom } from "@/state/classroom";
import { rankingViewAtom } from "@/state/ranking";
import {
	type RankingPreference,
	type RankingVisibility,
	trpc,
} from "@/utils/trpc";

/** O ranking da semana, com escolha de aula quando há mais de uma. */
function WeekSection({ preference }: { preference: RankingPreference }) {
	const sessions = useAtomValue(currentClassSessionsAtom);
	const [chosenId, setChosenId] = useState<string | null>(null);
	const [picking, setPicking] = useState(false);
	const selected =
		sessions.find((session) => session.id === chosenId) ?? sessions[0];

	if (!selected) {
		return (
			<StateCard
				title="Nenhuma aula ainda"
				message="Sincronize com o Classroom para ver o ranking das suas aulas."
			/>
		);
	}
	const Chevron = picking ? ChevronUp : ChevronDown;
	return (
		<View className="gap-2.5">
			<SectionTitle>Esta semana</SectionTitle>
			{sessions.length > 1 ? (
				<SettingsCard>
					<LinkRow
						testID="ranking-escolher-aula"
						title={selected.subject}
						description="Trocar de aula"
						right={<Chevron size={18} color="muted" />}
						onPress={() => setPicking((open) => !open)}
					/>
					{picking
						? sessions.map((session) => (
								<RadioRow
									key={session.id}
									title={session.subject}
									selected={session.id === selected.id}
									onPress={() => {
										setChosenId(session.id);
										setPicking(false);
									}}
								/>
							))
						: null}
				</SettingsCard>
			) : (
				<AppText variant="body" tone="primary" className="text-[15px]">
					{selected.subject}
				</AppText>
			)}
			<ClassRanking classSessionId={selected.id} preference={preference} />
		</View>
	);
}

export function RankingScreen({ onBack }: { onBack?: () => void }) {
	const [view, setView] = useAtom(rankingViewAtom);
	const [preference, setPreference] = useState<RankingPreference | null>(null);
	const [loadFailed, setLoadFailed] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveFailed, setSaveFailed] = useState(false);

	const load = useCallback(async () => {
		setLoadFailed(false);
		try {
			setPreference(await trpc.ranking.preference.query());
		} catch {
			setLoadFailed(true);
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	async function save(visibility: RankingVisibility, newNickname = false) {
		if (saving) return;
		setSaving(true);
		setSaveFailed(false);
		try {
			setPreference(
				await trpc.ranking.setPreference.mutate({ visibility, newNickname }),
			);
		} catch {
			setSaveFailed(true);
		} finally {
			setSaving(false);
		}
	}

	const visibility = preference?.visibility;

	return (
		<Container className="bg-surface-primary">
			<View className="gap-6 p-5 pb-10">
				<BackHeader title="Ranking" onBack={onBack} />

				{loadFailed ? (
					<StateCard
						title="Não foi possível carregar"
						message="Sua escolha continua a mesma. Verifique a conexão e tente de novo."
						actionLabel="Tentar de novo"
						onAction={load}
					/>
				) : null}
				{!preference && !loadFailed ? (
					<ActivityIndicator colorClassName="accent-accent-primary" />
				) : null}

				{preference ? (
					<>
						<View className="gap-2.5">
							<SectionTitle>Como os colegas veem você</SectionTitle>
							<SettingsCard>
								<RadioRow
									testID="ranking-hidden"
									title="Não apareço"
									selected={visibility === "hidden"}
									disabled={saving}
									onPress={() => save("hidden")}
								/>
								<RadioRow
									testID="ranking-nickname"
									title="Com apelido"
									description={
										visibility === "nickname" && preference.nickname
											? `Você aparece como ${preference.nickname}.`
											: "O app sorteia um apelido para você."
									}
									selected={visibility === "nickname"}
									disabled={saving}
									onPress={() => save("nickname")}
								/>
								<RadioRow
									testID="ranking-name"
									title="Com meu nome"
									selected={visibility === "name"}
									disabled={saving}
									onPress={() => save("name")}
								/>
								{visibility === "nickname" ? (
									<LinkRow
										testID="ranking-novo-apelido"
										title="Sortear outro apelido"
										onPress={() => save("nickname", true)}
									/>
								) : null}
							</SettingsCard>
							{saveFailed ? (
								<AppText variant="body" tone="danger" className="text-sm">
									Não foi possível salvar agora. Nada mudou.
								</AppText>
							) : null}
						</View>

						<View className="gap-2.5">
							<SettingsCard>
								<SwitchRow
									testID="ranking-ver"
									title="Mostrar o ranking para mim"
									description="Se comparar atrapalha, deixe desligado."
									value={view.visible}
									onChange={(visible) => setView({ visible })}
								/>
							</SettingsCard>
							<AppText
								variant="body"
								tone="secondary"
								className="text-[15px] leading-6"
							>
								Conta quantos quizzes você terminou na semana, até 3 por dia.
								Acertos, notas e velocidade ficam de fora.
							</AppText>
						</View>

						{view.visible ? <WeekSection preference={preference} /> : null}
					</>
				) : null}
			</View>
		</Container>
	);
}
