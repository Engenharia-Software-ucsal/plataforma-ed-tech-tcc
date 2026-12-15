import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { ScreenHeader } from "@/components/molecules/ScreenHeader";
import { StateCard } from "@/components/molecules/StateCard";
import { ReviewCard } from "@/components/organisms/ReviewCard";
import { QuizLengthPicker } from "@/features/quiz/QuizLengthPicker";
import { ReviewFallback } from "@/features/revisar/ReviewFallback";
import { useReviewViewModel } from "@/features/revisar/review.viewmodel";
import {
	MAX_QUIZZES_PER_DAY,
	returnLabel,
} from "@/features/revisar/revisar.model";

export function RevisarScreen() {
	const vm = useReviewViewModel(MAX_QUIZZES_PER_DAY);

	if (vm.view !== "ready") {
		return (
			<Container className="bg-surface-primary" insideTabs>
				<View className="gap-6 p-5">
					<ScreenHeader title="Revisar" guide="revisar" />
					<ReviewFallback view={vm.view} onRetry={vm.reload} />
				</View>
			</Container>
		);
	}

	const { plan, pending, scheduled, questions, startQuiz } = vm;
	const later = pending.length - plan.length;

	return (
		<Container className="bg-surface-primary" insideTabs>
			<View className="gap-6 p-5">
				<ScreenHeader title="Revisar" guide="revisar" />

				{plan.length > 0 && (
					<View className="gap-3">
						<View className="gap-0.5">
							<AppText
								variant="heading"
								tone="primary"
								className="font-semibold text-lg"
							>
								Hoje: {plan.length} {plan.length === 1 ? "quiz" : "quizzes"}
							</AppText>
							{plan.length > 1 && (
								<AppText variant="body" tone="muted" className="text-sm">
									Um já conta. Os outros podem esperar.
								</AppText>
							)}
						</View>
						{plan.map((item, index) => (
							<ReviewCard
								key={item.classSessionId}
								item={item}
								questions={questions}
								highlighted={index === 0}
								onStart={() => startQuiz(item.classSessionId)}
							/>
						))}
					</View>
				)}

				{plan.length === 0 && (
					<StateCard
						{...(pending.length > 0
							? {
									title: "Por hoje está feito",
									message:
										"Você já revisou bastante hoje. O resto pode ficar para amanhã.",
								}
							: scheduled.length > 0
								? {
										title: "Nada para revisar hoje",
										message: "As aulas voltam sozinhas na hora certa.",
									}
								: {
										title: "Suas revisões aparecem aqui",
										message:
											"Faça o primeiro quiz de uma aula e o app marca quando vale voltar a ela.",
									})}
					/>
				)}

				{later > 0 && (
					<AppText variant="body" tone="muted" className="text-sm">
						{later === 1
							? "Mais 1 aula fica para outro dia."
							: `Mais ${later} aulas ficam para outro dia.`}
					</AppText>
				)}

				<QuizLengthPicker />

				{scheduled.length > 0 && (
					<View className="gap-2.5">
						<AppText
							variant="heading"
							tone="primary"
							className="font-semibold text-lg"
						>
							Já em dia
						</AppText>
						<View className="rounded-lg-card border border-border-subtle bg-surface-secondary px-4">
							{scheduled.map((item, index) => (
								<View
									key={item.classSessionId}
									className={`min-h-12 flex-row items-center justify-between gap-3 py-3 ${
										index > 0 ? "border-border-subtle border-t" : ""
									}`}
								>
									<AppText
										variant="body"
										tone="primary"
										className="flex-1 text-[15px]"
									>
										{item.subject}
									</AppText>
									<AppText variant="body" tone="muted" className="text-sm">
										{returnLabel(item.dueInDays)}
									</AppText>
								</View>
							))}
						</View>
					</View>
				)}
			</View>
		</Container>
	);
}
