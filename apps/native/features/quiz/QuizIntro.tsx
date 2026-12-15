import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { SectionTitle } from "@/components/molecules/SettingsList";
import { QuizSourceLine } from "@/features/quiz/QuizSourceLine";

/** Para quem pediu para saber antes o que vai acontecer (ver "Meu jeito de aprender"). */
export function QuizIntro({
	total,
	options,
	sources = [],
	gradual = false,
	onStart,
}: {
	total: number;
	/** Quantas alternativas cada pergunta tem. */
	options: number;
	/** Documentos de onde saíram as perguntas. */
	sources?: string[];
	/** Ordem fixa, do mais fácil ao mais difícil. */
	gradual?: boolean;
	onStart: () => void;
}) {
	const steps = [
		`São ${total} ${total === 1 ? "pergunta" : "perguntas"}, uma por tela. Não há tempo contando.`,
		`Em cada uma, você marca 1 de ${options} respostas e quanta certeza tem.`,
		gradual
			? "Elas começam mais fáceis e sobem aos poucos. As difíceis trazem a etiqueta “Desafio”."
			: "A próxima pergunta depende de como você foi na anterior. As difíceis trazem a etiqueta “Desafio”.",
		"Depois de conferir, aparece a resposta certa e o porquê.",
		"Se sair antes do fim, as respostas não são salvas.",
	];
	return (
		<View className="gap-5">
			<View className="gap-4 rounded-lg-card border border-border-subtle bg-surface-secondary p-5">
				<AppText
					variant="heading"
					tone="primary"
					className="font-semibold text-lg"
				>
					O que vai acontecer
				</AppText>
				{steps.map((step, index) => (
					<View key={step} className="flex-row gap-3">
						<AppText
							variant="body"
							tone="accent"
							className="font-bold text-[15px] leading-6"
						>
							{index + 1}
						</AppText>
						<AppText
							variant="body"
							tone="secondary"
							className="flex-1 text-[15px] leading-6"
						>
							{step}
						</AppText>
					</View>
				))}
			</View>
			{sources.length > 0 ? (
				<View className="gap-2">
					<SectionTitle>De onde vêm as perguntas</SectionTitle>
					{sources.map((source) => (
						<QuizSourceLine key={source} title={source} />
					))}
				</View>
			) : null}
			<AppButton testID="quiz-comecar" label="Começar" onPress={onStart} />
		</View>
	);
}
