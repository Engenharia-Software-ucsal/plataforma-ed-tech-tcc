import { type Href, useRouter } from "expo-router";
import { useAtomValue } from "jotai";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import {
	ClipboardList,
	FileText,
	Link2,
	Play,
	Table2,
} from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	LinkRow,
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { StateCard } from "@/components/molecules/StateCard";
import { SyncRow } from "@/components/molecules/SyncRow";
import { AulaNotFound } from "@/features/aula-detalhes/AulaNotFound";
import type { ClassroomFile } from "@/features/aula-detalhes/aulaDetalhes.model";
import { useAulaDetalhesViewModel } from "@/features/aula-detalhes/aulaDetalhes.viewmodel";
import { documentsSummary } from "@/features/aula-detalhes/documentos";
import {
	groupMaterials,
	materialDescription,
} from "@/features/aula-detalhes/materiais";
import { openExternalLink } from "@/lib/external-link";
import { quizLengthAtom } from "@/state/quiz-length";

const ICON: Record<string, typeof FileText> = {
	assignment: ClipboardList,
	video: Play,
	link: Link2,
	xlsx: Table2,
};

/** Tocar no nome abre no Classroom; o botão à direita é só dos arquivos que viram quiz. */
function MaterialRow({
	file,
	description,
	action,
}: {
	file: ClassroomFile;
	description: string;
	action?: { label: string; hint: string; onPress: () => void };
}) {
	const Icon = ICON[file.materialType ?? ""] ?? FileText;
	return (
		<View className="flex-row items-center">
			<Pressable
				testID={`file-row-${file.id}`}
				onPress={() => openExternalLink(file.fileUrl ?? "")}
				accessibilityRole="link"
				accessibilityHint="Abre fora do app"
				className="min-h-16 flex-1 flex-row items-center gap-3 px-4 py-3 active:opacity-80"
			>
				<Icon size={22} color="accent" />
				<View className="flex-1 gap-0.5">
					<AppText
						variant="body"
						tone="primary"
						className="text-[15px] leading-5"
					>
						{file.name}
					</AppText>
					<AppText
						variant="body"
						tone="muted"
						className="text-[13px] leading-5"
					>
						{description}
					</AppText>
				</View>
			</Pressable>
			{action ? (
				<Pressable
					testID={`quiz-source-${file.id}`}
					onPress={action.onPress}
					accessibilityRole="button"
					accessibilityLabel={action.hint}
					className="mr-3 min-h-11 justify-center rounded-sm-card border border-accent-primary px-3 active:opacity-70"
				>
					<AppText
						variant="body"
						tone="accent"
						className="font-semibold text-sm"
					>
						{action.label}
					</AppText>
				</Pressable>
			) : null}
		</View>
	);
}

export function MateriaisScreen() {
	const router = useRouter();
	const questions = useAtomValue(quizLengthAtom);
	const { data, pdfs, deadlines, readingOf, retryReading } =
		useAulaDetalhesViewModel();
	if (!data) return <AulaNotFound />;

	const now = new Date();
	const groups = groupMaterials(data.files);

	function actionFor(file: ClassroomFile) {
		if (file.materialType !== "pdf") return undefined;
		const status = readingOf(file.id)?.status;
		if (status === "failed")
			return {
				label: "Ler de novo",
				hint: `Tentar ler ${file.name} de novo`,
				onPress: () => void retryReading().catch(() => {}),
			};
		if (status && status !== "ready") return undefined;
		return {
			label: "Quiz",
			hint: `Fazer quiz só de ${file.name}`,
			onPress: () =>
				router.push(
					`/quiz?classSessionId=${data?.id}&materialId=${file.id}` as Href,
				),
		};
	}

	return (
		<Container className="bg-surface-primary">
			<View className="gap-5 p-5">
				<BackHeader
					title="Materiais"
					onBack={() => router.back()}
					guide="materiais"
				/>
				<View className="gap-1">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-lg"
					>
						{data.subject}
					</AppText>
					<SyncRow />
				</View>

				{groups.length === 0 ? (
					<StateCard
						title="Nada publicado ainda"
						message="Quando o professor publicar um material ou uma atividade no Classroom, aparece aqui."
					/>
				) : (
					<AppText variant="body" tone="muted" className="text-sm leading-5">
						Toque no nome para abrir.
						{pdfs.length > 0
							? ` “Quiz” faz ${questions} perguntas só daquele arquivo.`
							: ""}
					</AppText>
				)}
				{pdfs.length > 0 ? (
					<SettingsCard>
						<LinkRow
							testID="abrir-documentos"
							icon={<FileText size={20} color="accent" />}
							title="Leitura dos documentos"
							description={documentsSummary(pdfs)}
							onPress={() =>
								router.push(`/aula-documentos?id=${data.id}` as Href)
							}
						/>
					</SettingsCard>
				) : null}
				{groups.map((group) => (
					<View key={group.title} className="gap-2.5">
						<SectionTitle>{group.title}</SectionTitle>
						<SettingsCard>
							{group.files.map((file) => (
								<MaterialRow
									key={file.id}
									file={file}
									description={materialDescription(file, {
										deadline: deadlines.find(
											({ id }) => id === file.googleMaterialId,
										),
										reading: readingOf(file.id),
										now,
									})}
									action={actionFor(file)}
								/>
							))}
						</SettingsCard>
					</View>
				))}
			</View>
		</Container>
	);
}
