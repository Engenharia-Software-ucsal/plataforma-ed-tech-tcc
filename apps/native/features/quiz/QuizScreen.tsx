import { useRouter } from "expo-router";
import { useAtomValue } from "jotai";
import { type ReactNode, useRef, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	type ScrollView,
	View,
} from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Chip } from "@/components/atoms/Chip";
import { ArrowRight, X } from "@/components/atoms/icons";
import { StudyText } from "@/components/atoms/StudyText";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import { QuizOptionRow } from "@/components/molecules/QuizOptionRow";
import { ReadAloudButton } from "@/components/molecules/ReadAloudButton";
import { GuideButton } from "@/features/ajuda/GuideButton";
import { CertaintyPicker } from "@/features/quiz/CertaintyPicker";
import { QuizFeedback } from "@/features/quiz/QuizFeedback";
import { QuizHint } from "@/features/quiz/QuizHint";
import { QuizIntro } from "@/features/quiz/QuizIntro";
import { QuizScratchpad } from "@/features/quiz/QuizScratchpad";
import { QuizSourceLine } from "@/features/quiz/QuizSourceLine";
import {
	OPTION_LETTERS,
	questionToSpeech,
	withFewerOptions,
} from "@/features/quiz/quiz.model";
import { useQuizViewModel } from "@/features/quiz/quiz.viewmodel";
import { supportsAtom, useReduceMotion } from "@/state/learning";

export function QuizScreen({
	classSessionId,
	materialId,
	quizId,
}: {
	classSessionId?: string;
	materialId?: string;
	quizId?: string;
}) {
	const router = useRouter();
	const supports = useAtomValue(supportsAtom);
	const reduceMotion = useReduceMotion();
	const scrollRef = useRef<ScrollView>(null);
	const [writing, setWriting] = useState(false);
	const [started, setStarted] = useState(!supports.previewFirst);
	const {
		status,
		errorMessage,
		quizId: loadedQuizId,
		question: loadedQuestion,
		sources,
		index,
		total,
		isLast,
		selectedOptionId,
		selectOption,
		phase,
		certainty,
		setCertainty,
		canCheck,
		check,
		reveal,
		goNext,
		submitting,
		submitError,
	} = useQuizViewModel({ classSessionId, materialId, quizId });

	const question =
		loadedQuestion && supports.fewerOptions
			? withFewerOptions(loadedQuestion)
			: loadedQuestion;

	async function handleNext() {
		const outcome = await goNext();
		if (outcome === "submitted") {
			router.replace("/quiz-resultado");
		}
	}

	if (status === "loading") {
		return (
			<Container className="bg-surface-primary">
				<View className="flex-1 items-center justify-center gap-4 p-5">
					<ActivityIndicator colorClassName="accent-accent-primary" />
					<AppText variant="body" tone="muted">
						Preparando o quiz da aula...
					</AppText>
				</View>
			</Container>
		);
	}

	if (status === "error" || !question) {
		return (
			<Container className="bg-surface-primary">
				<View className="flex-1 items-center justify-center gap-4 p-5">
					<AppText
						variant="heading"
						tone="primary"
						className="text-center font-semibold"
					>
						Não foi possível gerar o quiz
					</AppText>
					<AppText variant="body" tone="muted" className="text-center text-sm">
						{errorMessage ?? "Tente novamente em alguns instantes."}
					</AppText>
					<AppButton
						label="Voltar"
						variant="outline"
						onPress={() => router.back()}
					/>
				</View>
			</Container>
		);
	}

	if (!started) {
		return (
			<Container className="bg-surface-primary">
				<View className="gap-5 p-5">
					<BackHeader title="Quiz de Revisão" onBack={() => router.back()} />
					<QuizIntro
						total={total}
						options={question.options.length}
						sources={sources}
						gradual={supports.gradual}
						onStart={() => setStarted(true)}
					/>
				</View>
			</Container>
		);
	}

	const answering = phase === "answer";
	// Uma decisão por vez: a certeza só aparece depois da resposta.
	const askCertainty = !supports.stepByStep || selectedOptionId !== null;
	// A barra só anda quando a pergunta foi conferida.
	const progressPercent = ((index + (answering ? 0 : 1)) / total) * 100;

	/** Em tela pequena a certeza fica abaixo da dobra; depois da resposta, é o próximo passo. */
	function choose(optionId: string) {
		const first = selectedOptionId === null;
		selectOption(optionId);
		if (first) {
			setTimeout(
				() => scrollRef.current?.scrollToEnd({ animated: !reduceMotion }),
				50,
			);
		}
	}

	/** Pergunta nova ou resposta na tela: começa a ler do topo. */
	const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });

	function checkAnswer() {
		check();
		toTop();
	}

	function revealAnswer() {
		reveal();
		toTop();
	}

	async function advance() {
		await handleNext();
		toTop();
	}

	let footer: ReactNode = null;
	if (answering) {
		footer = (
			<>
				{askCertainty ? (
					<AppButton
						label="Conferir"
						onPress={checkAnswer}
						disabled={!canCheck}
					/>
				) : null}
				<Pressable
					testID="quiz-travei"
					onPress={revealAnswer}
					accessibilityRole="button"
					className="min-h-11 items-center justify-center active:opacity-70"
				>
					<AppText
						variant="body"
						tone="secondary"
						className="text-[15px] underline"
					>
						Travei nesta, quero ver a resposta
					</AppText>
				</Pressable>
			</>
		);
	} else if (!writing) {
		footer = (
			<View className="gap-2">
				{submitError ? (
					<AppText variant="body" tone="danger" className="text-sm">
						{submitError} Suas respostas continuam aqui.
					</AppText>
				) : null}
				<AppButton
					label={
						submitting
							? "Enviando..."
							: isLast
								? submitError
									? "Tentar enviar de novo"
									: "Terminar"
								: "Próxima pergunta"
					}
					onPress={advance}
					icon={<ArrowRight size={16} color="onAccent" />}
					disabled={submitting}
				/>
			</View>
		);
	}

	return (
		<Container
			className="bg-surface-primary"
			scrollRef={scrollRef}
			footer={footer}
		>
			<View className="gap-3 px-5 py-2">
				<View className="flex-row items-center gap-3">
					<Pressable
						testID="close-button"
						onPress={() => router.back()}
						accessibilityRole="button"
						accessibilityLabel="Sair do quiz"
						className="h-11 w-11 items-center justify-center rounded-lg-card border border-border-subtle bg-surface-secondary"
					>
						<X size={16} color="foreground" />
					</Pressable>
					<View className="flex-1 gap-1.5">
						<AppText
							variant="heading"
							tone="primary"
							className="font-bold text-base"
							accessibilityRole="header"
						>
							Pergunta {index + 1} de {total}
						</AppText>
						<View className="h-1.5 rounded-full bg-border-subtle">
							<View
								className="h-1.5 rounded-full bg-accent-primary"
								style={{ width: `${progressPercent}%` }}
							/>
						</View>
					</View>
					<GuideButton guide="quiz" />
				</View>

				<View className="gap-2 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
					<View className="flex-row flex-wrap gap-2">
						<Chip label={question.topic} tone="accent" />
						{question.difficulty === "dificil" ? (
							<Chip label="Desafio" tone="warning" />
						) : null}
					</View>
					<StudyText
						variant="heading"
						tone="primary"
						className="font-semibold text-[17px]"
					>
						{question.text}
					</StudyText>
					{/* Depois de conferir, a fonte aparece junto do trecho e com o link. */}
					{answering && question.source ? (
						<QuizSourceLine title={question.source.title} />
					) : null}
					{answering ? (
						<ReadAloudButton
							label="Ouvir a pergunta"
							text={questionToSpeech(question)}
						/>
					) : null}
				</View>

				{answering ? (
					<>
						<View className={supports.easyTouch ? "gap-4" : "gap-2"}>
							{question.options.map((option, optionIndex) => (
								<QuizOptionRow
									key={option.id}
									letter={OPTION_LETTERS[optionIndex] ?? "?"}
									text={option.text}
									selected={option.id === selectedOptionId}
									large={supports.easyTouch}
									onPress={() => choose(option.id)}
								/>
							))}
						</View>
						{supports.gradual && question.hint ? (
							<QuizHint key={`dica-${question.id}`} text={question.hint} />
						) : null}
						{supports.scratchpad ? <QuizScratchpad key={question.id} /> : null}
						{askCertainty ? (
							<CertaintyPicker
								value={certainty}
								onChange={setCertainty}
								explain={supports.explainChoices}
								large={supports.easyTouch}
							/>
						) : (
							<AppText variant="body" tone="secondary" className="text-[15px]">
								Primeiro, escolha uma resposta.
							</AppText>
						)}
					</>
				) : (
					<QuizFeedback
						key={question.id}
						collapseExcerpt={supports.collapseLongText}
						quizId={loadedQuizId}
						onWritingChange={setWriting}
						question={question}
						selectedOptionId={selectedOptionId}
						certainty={certainty}
					/>
				)}
			</View>
		</Container>
	);
}
