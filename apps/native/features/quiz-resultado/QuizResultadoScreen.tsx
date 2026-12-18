import { type Href, useRouter } from "expo-router";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { CompletedLogo } from "@/components/atoms/Logo";
import { Container } from "@/components/container";
import { TopicResultRow } from "@/components/molecules/TopicResultRow";
import { useQuizResultadoViewModel } from "@/features/quiz-resultado/quizResultado.viewmodel";

export function QuizResultadoScreen({ onBack }: { onBack?: () => void } = {}) {
	const router = useRouter();
	const { result, subject, returns, suggestion } = useQuizResultadoViewModel();

	if (!result) {
		return (
			<Container className="bg-surface-primary" isScrollable={false}>
				<View className="flex-1 items-center justify-center gap-4 px-7">
					<AppText
						variant="heading"
						tone="primary"
						className="text-center font-semibold"
					>
						Nenhum resultado recente
					</AppText>
					<AppButton
						label="Voltar"
						variant="outline"
						onPress={() => onBack?.()}
					/>
				</View>
			</Container>
		);
	}

	const { correct, total, topics } = result;

	return (
		<Container className="bg-surface-primary">
			<View className="flex-1 gap-6 p-5">
				<View className="items-center gap-5 pt-6">
					<CompletedLogo size={112} />
					<View className="items-center gap-1.5">
						<AppText
							variant="heading"
							tone="primary"
							className="text-center font-bold text-2xl"
							accessibilityRole="header"
						>
							Já valeu por hoje
						</AppText>
						<AppText
							variant="body"
							tone="secondary"
							className="text-center text-base"
						>
							Você acertou {correct} de {total}
							{subject ? ` em ${subject}` : ""}.
						</AppText>
					</View>
				</View>

				<View className="rounded-lg-card border border-border-subtle bg-surface-secondary px-4">
					{topics.map((topic, index) => (
						<View
							key={topic.questionId}
							className={index > 0 ? "border-border-subtle border-t" : ""}
						>
							<TopicResultRow
								label={topic.label}
								outcome={topic.outcome}
								source={topic.source}
							/>
						</View>
					))}
				</View>

				{returns ? (
					<AppText
						variant="body"
						tone="secondary"
						className="text-center text-[15px] leading-6"
					>
						{returns}. Não precisa decorar agora.
					</AppText>
				) : null}

				<View className="mt-auto gap-2.5">
					<AppButton label="Parar por aqui" onPress={() => onBack?.()} />
					{suggestion ? (
						<AppButton
							label={`Fazer mais um: ${suggestion.subject}`}
							variant="outline"
							onPress={() =>
								router.replace(
									`/quiz?classSessionId=${suggestion.classSessionId}` as Href,
								)
							}
						/>
					) : null}
				</View>
			</View>
		</Container>
	);
}
