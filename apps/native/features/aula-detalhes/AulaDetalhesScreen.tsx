import { type Href, useRouter } from "expo-router";
import { useAtomValue, useSetAtom } from "jotai";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Chip } from "@/components/atoms/Chip";
import {
	BookOpen,
	ClipboardList,
	Clock3,
	FileText,
	MapPin,
	PenLine,
	User,
} from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	LinkRow,
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { AulaNotFound } from "@/features/aula-detalhes/AulaNotFound";
import type { AulaDetalhesData } from "@/features/aula-detalhes/aulaDetalhes.model";
import { useAulaDetalhesViewModel } from "@/features/aula-detalhes/aulaDetalhes.viewmodel";
import { documentsSummary } from "@/features/aula-detalhes/documentos";
import { EditScheduleSheet } from "@/features/aula-detalhes/EditScheduleSheet";
import { quizSourcesSummary } from "@/features/aula-detalhes/materiais";
import { roomLabel, scheduleLabel } from "@/features/aulas/schedule";
import { dueLabel, weekDeadlines } from "@/features/hoje/deadlines";
import { QuizLengthPicker } from "@/features/quiz/QuizLengthPicker";
import { openExternalLink } from "@/lib/external-link";
import { createClassNoteAction, errorMessage } from "@/state/notes";
import { quizLengthAtom } from "@/state/quiz-length";

export function AulaDetalhesScreen() {
	const { data, ...vm } = useAulaDetalhesViewModel();
	return data ? <AulaDetalhesContent data={data} {...vm} /> : <AulaNotFound />;
}

function InfoLine({ icon, children }: { icon: ReactNode; children: string }) {
	return (
		<View className="flex-row items-center gap-3">
			{icon}
			<AppText
				variant="body"
				tone="secondary"
				className="flex-1 text-[15px] leading-6"
			>
				{children}
			</AppText>
		</View>
	);
}

function itemCount(total: number): string {
	if (total === 0) return "Nada publicado ainda";
	return total === 1 ? "1 item" : `${total} itens`;
}

function AulaDetalhesContent({
	data,
	pdfs,
	deadlines,
	updateSchedule,
}: Omit<ReturnType<typeof useAulaDetalhesViewModel>, "data"> & {
	data: AulaDetalhesData;
}) {
	const router = useRouter();
	const createClassNote = useSetAtom(createClassNoteAction);
	const questions = useAtomValue(quizLengthAtom);
	const [editing, setEditing] = useState(false);
	const [creatingNote, setCreatingNote] = useState(false);
	const [noteError, setNoteError] = useState<string | null>(null);

	const now = new Date();
	const due = weekDeadlines(deadlines, now);
	const quiz = quizSourcesSummary(pdfs);
	const [startTime = "", endTime = ""] = data.schedule.split(" - ");
	const schedule = scheduleLabel({
		startTime,
		endTime,
		weekdays: data.weekdays,
	});

	async function writeNote() {
		if (creatingNote) return;
		setCreatingNote(true);
		setNoteError(null);
		try {
			const note = await createClassNote(data);
			router.push(`/nota-detalhes?id=${note.id}` as Href);
		} catch (error) {
			setNoteError(errorMessage(error));
		} finally {
			setCreatingNote(false);
		}
	}

	return (
		<Container className="bg-surface-primary">
			<View className="gap-6 p-5">
				<BackHeader title="Aula" onBack={() => router.back()} guide="aula" />

				<View className="gap-3">
					<AppText
						variant="heading"
						tone="primary"
						className="font-bold text-2xl"
					>
						{data.subject}
					</AppText>
					<View className="gap-1.5">
						<InfoLine icon={<Clock3 size={18} color="muted" />}>
							{schedule ?? "Dia e horário não informados"}
						</InfoLine>
						<InfoLine icon={<MapPin size={18} color="muted" />}>
							{roomLabel(data.room) ?? "Sala não informada"}
						</InfoLine>
						<InfoLine icon={<User size={18} color="muted" />}>
							{data.professor}
						</InfoLine>
					</View>
					<View className="flex-row">
						<AppButton
							testID="edit-schedule-button"
							label="Editar horário"
							variant="outline"
							icon={<PenLine size={16} color="foreground" />}
							onPress={() => setEditing(true)}
						/>
					</View>
				</View>

				{due.length > 0 ? (
					<View className="gap-2.5">
						<SectionTitle>Entregas desta semana</SectionTitle>
						<SettingsCard>
							{due.map((deadline) => (
								<LinkRow
									key={deadline.id}
									testID={`entrega-${deadline.id}`}
									icon={<ClipboardList size={20} color="warning" />}
									title={deadline.title}
									description={`Até ${dueLabel(new Date(deadline.dueAt), now)}`}
									onPress={() => openExternalLink(deadline.url)}
								/>
							))}
						</SettingsCard>
					</View>
				) : null}

				<View className="gap-2.5">
					<SectionTitle>Estudar esta aula</SectionTitle>
					<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
						<AppText
							variant="body"
							tone="secondary"
							className="text-[15px] leading-6"
						>
							{quiz.message}
						</AppText>
						{quiz.ready ? <QuizLengthPicker /> : null}
						<AppButton
							testID="quiz-da-aula"
							label={`Fazer quiz de ${questions} perguntas`}
							disabled={!quiz.ready}
							onPress={() =>
								router.push(`/quiz?classSessionId=${data.id}` as Href)
							}
						/>
					</View>
					<SettingsCard>
						<LinkRow
							testID="nota-da-aula"
							icon={<PenLine size={20} color="accent" />}
							title={creatingNote ? "Criando a nota..." : "Escrever uma nota"}
							description="Com as suas palavras, antes de rever o material."
							onPress={writeNote}
						/>
					</SettingsCard>
					{noteError ? (
						<AppText variant="body" tone="danger" className="text-sm">
							{noteError}
						</AppText>
					) : null}
				</View>

				<View className="gap-2.5">
					<SectionTitle>Do Classroom</SectionTitle>
					<SettingsCard>
						<LinkRow
							testID="abrir-materiais"
							icon={<BookOpen size={20} color="accent" />}
							title="Materiais e atividades"
							description={itemCount(data.files.length)}
							onPress={() =>
								router.push(`/aula-materiais?id=${data.id}` as Href)
							}
						/>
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
				</View>

				{data.topics.length > 0 ? (
					<View className="gap-2.5">
						<SectionTitle>Assuntos</SectionTitle>
						<View className="flex-row flex-wrap gap-2">
							{data.topics.map((topic) => (
								<Chip key={topic} label={topic} tone="accent" />
							))}
						</View>
					</View>
				) : null}
			</View>
			{editing ? (
				<EditScheduleSheet
					data={data}
					onSave={updateSchedule}
					onClose={() => setEditing(false)}
				/>
			) : null}
		</Container>
	);
}
