import { type Href, useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { ScreenHeader } from "@/components/molecules/ScreenHeader";
import { SectionTitle } from "@/components/molecules/SettingsList";
import { SyncRow } from "@/components/molecules/SyncRow";
import { ClassCard } from "@/components/organisms/ClassCard";
import { useAulasViewModel } from "@/features/aulas/aulas.viewmodel";
import type { ClassroomSyncStatus } from "@/state/classroom";

const EMPTY_MESSAGE: Record<ClassroomSyncStatus, string> = {
	idle: "Toque em Atualizar para buscar suas aulas no Classroom.",
	syncing: "Buscando suas aulas no Classroom...",
	synced: "Nenhuma aula encontrada no seu Classroom.",
	error: "Suas aulas vão aparecer aqui depois de atualizar.",
};

export function AulasScreen() {
	const router = useRouter();
	const {
		next,
		others,
		missingWeekdays,
		semesters,
		selectedSemester,
		setSelectedSemester,
		syncStatus,
		dueCount,
	} = useAulasViewModel();
	const openClass = (id: string) =>
		router.push(`/aula-detalhes?id=${id}` as Href);

	return (
		<Container className="bg-surface-primary" insideTabs>
			<View className="gap-5 p-5">
				<ScreenHeader title="Aulas" guide="aulas" />
				<SyncRow />

				{semesters.length > 1 && (
					<View className="flex-row flex-wrap gap-2">
						{[...semesters, "todos"].map((semester) => {
							const active = selectedSemester === semester;
							return (
								<Pressable
									key={semester}
									testID={`semester-chip-${semester}`}
									onPress={() => setSelectedSemester(semester)}
									accessibilityRole="radio"
									accessibilityState={{ checked: active }}
									className={`min-h-11 justify-center rounded-full border px-4 ${
										active
											? "border-accent-primary bg-accent-primary"
											: "border-border-subtle bg-surface-secondary"
									}`}
								>
									<AppText
										variant="body"
										tone={active ? "onAccent" : "muted"}
										className="font-semibold text-sm"
									>
										{semester === "todos" ? "Todos" : semester}
									</AppText>
								</Pressable>
							);
						})}
					</View>
				)}

				{next && (
					<ClassCard
						session={next.session}
						next={next.when}
						dueCount={dueCount(next.session.id)}
						onPress={() => openClass(next.session.id)}
					/>
				)}
				{missingWeekdays && (
					<AppText variant="body" tone="muted" className="text-sm leading-5">
						Para ver sua próxima aula aqui, abra uma aula e informe os dias em
						“Editar horário”.
					</AppText>
				)}

				<View className="gap-3">
					{next && others.length > 0 ? (
						<SectionTitle>Outras aulas</SectionTitle>
					) : null}
					{!next && others.length === 0 && (
						<AppText variant="body" tone="muted" className="text-[15px]">
							{EMPTY_MESSAGE[syncStatus]}
						</AppText>
					)}
					{others.map((session) => (
						<ClassCard
							key={session.id}
							session={session}
							dueCount={dueCount(session.id)}
							onPress={() => openClass(session.id)}
						/>
					))}
				</View>
			</View>
		</Container>
	);
}
