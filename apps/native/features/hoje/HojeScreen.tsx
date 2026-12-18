import { type Href, useRouter } from "expo-router";
import { useAtom } from "jotai";
import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { ScreenHeader } from "@/components/molecules/ScreenHeader";
import { SegmentedFilter } from "@/components/molecules/SegmentedFilter";
import { StateCard } from "@/components/molecules/StateCard";
import { ReviewCard } from "@/components/organisms/ReviewCard";
import { DeadlinesCard } from "@/features/hoje/DeadlinesCard";
import { ENERGY_LEVELS, ENERGY_QUIZZES } from "@/features/hoje/hoje.model";
import { LearningInvite } from "@/features/hoje/LearningInvite";
import { ReviewFallback } from "@/features/revisar/ReviewFallback";
import { useReviewViewModel } from "@/features/revisar/review.viewmodel";
import { energyAtom } from "@/state/review";

function todayLabel(): string {
	const label = new Date().toLocaleDateString("pt-BR", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	return label.charAt(0).toUpperCase() + label.slice(1);
}

export function HojeScreen() {
	const [energy, setEnergy] = useAtom(energyAtom);
	const quizzes = ENERGY_QUIZZES[energy];
	const vm = useReviewViewModel(quizzes);

	return (
		<Container className="bg-surface-primary" insideTabs>
			<View className="gap-6 p-5">
				<ScreenHeader title="Hoje" subtitle={todayLabel()} guide="hoje" />
				<LearningInvite />

				<View className="gap-2.5">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-base"
					>
						Como está sua energia?
					</AppText>
					<SegmentedFilter
						options={ENERGY_LEVELS}
						value={energy}
						onChange={setEnergy}
					/>
					<AppText variant="body" tone="muted" className="text-sm">
						{quizzes === 1
							? "Um quiz já basta."
							: `Até ${quizzes} quizzes. Um já conta.`}
					</AppText>
				</View>

				{vm.view === "ready" ? (
					<Suggestions vm={vm} />
				) : (
					<ReviewFallback view={vm.view} onRetry={vm.reload} />
				)}

				<DeadlinesCard />
			</View>
		</Container>
	);
}

type ReadyViewModel = Extract<
	ReturnType<typeof useReviewViewModel>,
	{ view: "ready" }
>;

function Suggestions({ vm }: { vm: ReadyViewModel }) {
	const router = useRouter();
	const [first, ...others] = vm.plan;

	if (first) {
		return (
			<>
				<ReviewCard
					item={first}
					questions={vm.questions}
					highlighted
					onStart={() => vm.startQuiz(first.classSessionId)}
				/>
				{others.length > 0 && (
					<View className="gap-2.5">
						<AppText
							variant="heading"
							tone="muted"
							className="font-semibold text-sm"
						>
							Depois, se quiser
						</AppText>
						{others.map((item) => (
							<ReviewCard
								key={item.classSessionId}
								item={item}
								questions={vm.questions}
								onStart={() => vm.startQuiz(item.classSessionId)}
							/>
						))}
					</View>
				)}
			</>
		);
	}

	const extra = vm.pending[0];
	if (extra) {
		return (
			<StateCard
				title="Por hoje está feito"
				message={`Você já fez ${vm.doneToday === 1 ? "1 quiz" : `quiz de ${vm.doneToday} aulas`} hoje. Descansar também ajuda a fixar.`}
				actionLabel="Quero fazer mais um"
				onAction={() => vm.startQuiz(extra.classSessionId)}
			/>
		);
	}

	if (vm.scheduled.length > 0) {
		return (
			<StateCard
				title="Tudo em dia"
				message="Nenhuma aula precisa de revisão hoje. Em Revisar você vê quando cada uma volta."
				actionLabel="Ver Revisar"
				onAction={() => router.navigate("/(tabs)/revisar" as Href)}
			/>
		);
	}

	if (vm.syncing) {
		return (
			<StateCard
				title="Buscando suas aulas"
				message="Estamos lendo suas turmas no Classroom. Pode usar o app enquanto isso."
			/>
		);
	}

	return (
		<StateCard
			title="Ainda não há quiz para sugerir"
			message="A sugestão do dia aparece aqui quando os materiais das suas aulas no Classroom forem lidos."
			actionLabel="Ver minhas aulas"
			onAction={() => router.navigate("/(tabs)/aulas")}
		/>
	);
}
