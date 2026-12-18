import { useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import {
	Ban,
	CircleCheck,
	Clock3,
	RefreshCw,
	TriangleAlert,
} from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { StateCard } from "@/components/molecules/StateCard";
import { AulaNotFound } from "@/features/aula-detalhes/AulaNotFound";
import { useAulaDetalhesViewModel } from "@/features/aula-detalhes/aulaDetalhes.viewmodel";
import {
	type ClassDocument,
	documentsSummary,
	failureText,
	groupDocuments,
} from "@/features/aula-detalhes/documentos";

function DocumentGroup({
	title,
	documents,
	icon,
	describe,
	action,
}: {
	title: string;
	documents: ClassDocument[];
	icon: ReactNode;
	describe: (document: ClassDocument) => string;
	action?: ReactNode;
}) {
	if (documents.length === 0) return null;
	return (
		<View className="gap-2.5">
			<SectionTitle>{`${title} (${documents.length})`}</SectionTitle>
			<SettingsCard>
				{documents.map((document) => (
					<View
						key={document.id}
						testID={`documento-${document.id}`}
						accessible
						className="min-h-14 flex-row items-center gap-3 px-4 py-3"
					>
						{icon}
						<View className="flex-1 gap-0.5">
							<AppText
								variant="body"
								tone="primary"
								className="text-[15px] leading-5"
							>
								{document.name}
							</AppText>
							<AppText
								variant="body"
								tone="muted"
								className="text-[13px] leading-5"
							>
								{describe(document)}
							</AppText>
						</View>
					</View>
				))}
			</SettingsCard>
			{action}
		</View>
	);
}

const whyNot = ({ reading }: ClassDocument) =>
	reading ? failureText(reading) : "";

/** O que o app leu dos documentos da aula, o que está na fila e o que falhou. */
export function DocumentosScreen() {
	const router = useRouter();
	const { data, pdfs, retryReading } = useAulaDetalhesViewModel();
	const [retrying, setRetrying] = useState(false);
	const [retryError, setRetryError] = useState(false);
	if (!data) return <AulaNotFound />;

	const { ready, reading, failed, unsupported, checking } =
		groupDocuments(pdfs);
	const readyPercent = pdfs.length > 0 ? (ready.length / pdfs.length) * 100 : 0;

	async function retry() {
		if (retrying) return;
		setRetrying(true);
		setRetryError(false);
		try {
			await retryReading();
		} catch {
			setRetryError(true);
		} finally {
			setRetrying(false);
		}
	}

	return (
		<Container className="bg-surface-primary">
			<View className="gap-5 p-5">
				<BackHeader
					title="Leitura dos documentos"
					onBack={() => router.back()}
					guide="documentos"
				/>
				<View className="gap-2">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-lg"
					>
						{data.subject}
					</AppText>
					{pdfs.length > 0 ? (
						<AppText
							testID="documentos-resumo"
							accessibilityLiveRegion="polite"
							variant="body"
							tone="secondary"
							className="text-[15px]"
						>
							{documentsSummary(pdfs)}
						</AppText>
					) : null}
					{pdfs.length > 0 && !checking ? (
						<View className="h-2 rounded-full bg-border-subtle">
							<View
								className="h-2 rounded-full bg-accent-primary"
								style={{ width: `${readyPercent}%` }}
							/>
						</View>
					) : null}
					<AppText variant="body" tone="muted" className="text-sm leading-5">
						Os quizzes saem só destes documentos. Avisos e atividades não
						entram.
					</AppText>
				</View>

				{pdfs.length === 0 ? (
					<StateCard
						title="Nenhum documento ainda"
						message="Quando o professor publicar um arquivo no Classroom, a leitura aparece aqui."
					/>
				) : null}

				<DocumentGroup
					title="Não deu para ler"
					documents={failed}
					icon={<TriangleAlert size={20} color="warning" />}
					describe={whyNot}
					action={
						<>
							<AppButton
								testID="documentos-tentar"
								variant="outline"
								label={retrying ? "Pedindo…" : "Tentar ler de novo"}
								icon={<RefreshCw size={16} color="foreground" />}
								onPress={retry}
								disabled={retrying}
							/>
							{retryError ? (
								<AppText variant="body" tone="danger" className="text-sm">
									Não foi possível pedir a leitura agora. Tente em alguns
									minutos.
								</AppText>
							) : null}
						</>
					}
				/>
				<DocumentGroup
					title="Lendo ou na fila"
					documents={reading}
					icon={<Clock3 size={20} color="muted" />}
					describe={(document) =>
						document.reading?.status === "processing"
							? "Lendo agora"
							: "Na fila"
					}
				/>
				<DocumentGroup
					title="Prontos para quiz"
					documents={ready}
					icon={<CircleCheck size={20} color="success" />}
					describe={() => "Lido"}
				/>
				<DocumentGroup
					title="Não viram quiz"
					documents={unsupported}
					icon={<Ban size={20} color="muted" />}
					describe={whyNot}
				/>
			</View>
		</Container>
	);
}
