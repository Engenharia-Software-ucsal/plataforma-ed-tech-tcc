import { useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { CircleCheckBig, Lightbulb } from "@/components/atoms/icons";
import { StudyText } from "@/components/atoms/StudyText";
import { ReadAloudButton } from "@/components/molecules/ReadAloudButton";
import { ExplainBox } from "@/features/quiz/ExplainBox";
import { QuizSourceLine } from "@/features/quiz/QuizSourceLine";
import {
	certaintyFeedback,
	type TrpcQuizQuestion,
} from "@/features/quiz/quiz.model";
import { openExternalLink } from "@/lib/external-link";
import type { Certainty } from "@/utils/trpc";

function Block({ title, children }: { title: string; children: string }) {
	return (
		<View className="gap-1.5 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
			<AppText variant="body" tone="primary" className="font-bold text-[15px]">
				{title}
			</AppText>
			<StudyText
				variant="body"
				tone="secondary"
				className="text-[15px] leading-6"
			>
				{children}
			</StudyText>
		</View>
	);
}

/** O que aparece depois de conferir: a resposta certa, o porquê e de onde veio. */
export function QuizFeedback({
	quizId,
	onWritingChange,
	question,
	selectedOptionId,
	certainty,
	collapseExcerpt = false,
}: {
	/** Sem ele não há como comparar a explicação do aluno. */
	quizId?: string;
	/** Enquanto ele escreve, a tela esconde "Próxima pergunta": uma ação em destaque por vez. */
	onWritingChange?: (writing: boolean) => void;
	question: TrpcQuizQuestion;
	selectedOptionId: string | null;
	certainty: Certainty | null;
	/** Deixa o trecho do material fechado até o aluno pedir. */
	collapseExcerpt?: boolean;
}) {
	const [explaining, setExplaining] = useState<"no" | "writing" | "done">("no");
	const writing = explaining === "writing";

	function change(next: typeof explaining) {
		setExplaining(next);
		onWritingChange?.(next === "writing");
	}
	const [excerptOpen, setExcerptOpen] = useState(!collapseExcerpt);
	const right = question.options.find((option) => option.correct);
	const chosen = question.options.find(
		(option) => option.id === selectedOptionId,
	);
	const correct = chosen?.correct ?? false;

	return (
		<View className="gap-3">
			<View
				accessibilityLiveRegion="polite"
				className={`flex-row gap-3 rounded-lg-card p-4 ${
					correct ? "bg-accent-light" : "bg-warning/15"
				}`}
			>
				{correct ? (
					<CircleCheckBig size={24} color="accent" />
				) : (
					<Lightbulb size={24} color="warning" />
				)}
				<View className="flex-1 gap-1">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-[17px]"
					>
						{correct ? "Isso: " : "A resposta é: "}
						{right?.text}
					</AppText>
					{chosen && !correct ? (
						<AppText variant="body" tone="secondary" className="text-sm">
							Você marcou: {chosen.text}
						</AppText>
					) : null}
					<AppText
						variant="body"
						tone="secondary"
						className="text-[15px] leading-6"
					>
						{certaintyFeedback(correct, certainty)}
					</AppText>
				</View>
			</View>
			{quizId && question.explanation && explaining === "no" ? (
				<AppButton
					testID="explicar"
					variant="outline"
					label="Explicar com minhas palavras"
					onPress={() => change("writing")}
				/>
			) : null}
			{quizId && explaining !== "no" ? (
				<ExplainBox
					quizId={quizId}
					questionId={question.id}
					onDone={() => change("done")}
					onCancel={() => change("no")}
				/>
			) : null}
			{question.explanation && !writing ? (
				<>
					<Block title="Por quê">{question.explanation}</Block>
					<ReadAloudButton
						label="Ouvir o porquê"
						text={`${right?.text ?? ""}.\n${question.explanation}`}
					/>
				</>
			) : null}
			{!writing && (question.source || question.sourceExcerpt) ? (
				<View
					testID="quiz-fonte"
					className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4"
				>
					<AppText
						variant="body"
						tone="primary"
						className="font-bold text-[15px]"
					>
						No material da aula
					</AppText>
					{question.source ? (
						<QuizSourceLine title={question.source.title} />
					) : null}
					{question.sourceExcerpt && excerptOpen ? (
						<View className="border-accent-primary border-l-2 pl-3">
							<StudyText
								variant="body"
								tone="secondary"
								className="text-[15px] leading-6"
							>
								{`“${question.sourceExcerpt}”`}
							</StudyText>
						</View>
					) : null}
					{question.sourceExcerpt && !excerptOpen ? (
						<AppButton
							variant="outline"
							label="Ver o trecho do material"
							onPress={() => setExcerptOpen(true)}
						/>
					) : null}
					{question.source ? (
						<AppButton
							testID="abrir-fonte"
							variant="outline"
							label="Abrir o documento"
							onPress={() => openExternalLink(question.source?.url ?? "")}
						/>
					) : null}
				</View>
			) : null}
		</View>
	);
}
