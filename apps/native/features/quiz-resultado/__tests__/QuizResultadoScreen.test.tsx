import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { lastQuizAttemptResultAtom } from "@/features/quiz/quiz.viewmodel";
import { QuizResultadoScreen } from "@/features/quiz-resultado/QuizResultadoScreen";
import type { ReviewItem } from "@/features/revisar/revisar.model";
import { newItem, scheduledItem } from "@/test-utils/review-fixtures";
import { trpc } from "@/utils/trpc";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
	useRouter: () => ({ replace: mockReplace }),
}));

async function open({
	items = [scheduledItem, newItem("redes", "Redes")] as ReviewItem[],
	doneToday = 1,
	onBack = undefined as (() => void) | undefined,
} = {}) {
	jest
		.spyOn(trpc.review.overview, "query")
		.mockResolvedValue({ items, doneToday });
	const store = createStore();
	store.set(lastQuizAttemptResultAtom, {
		quizId: "quiz-1",
		classSessionId: scheduledItem.classSessionId,
		score: 66.67,
		correct: 2,
		total: 3,
		topics: [
			{
				questionId: "q1",
				label: "Derivadas",
				correct: true,
				certainty: "certeza",
			},
			{ questionId: "q2", label: "Limites", correct: true, certainty: "chute" },
			{ questionId: "q3", label: "Integrais", correct: false },
		],
	});
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<QuizResultadoScreen onBack={onBack} />
			</Provider>
		</SafeAreaProvider>,
	);
}

afterEach(() => {
	jest.restoreAllMocks();
	mockReplace.mockClear();
});

describe("QuizResultadoScreen", () => {
	it("fecha a barra da marca, diz como foi cada assunto e quando a aula volta", async () => {
		await open();
		expect(screen.getByTestId("logo-completa")).toBeTruthy();
		expect(screen.getByText("Você acertou 2 de 3 em Cálculo.")).toBeTruthy();
		expect(screen.getByText("Acertou")).toBeTruthy();
		expect(screen.getByText("Acertou no chute")).toBeTruthy();
		expect(screen.getByText("Vale rever")).toBeTruthy();
		expect(screen.getByText(/Volta em 3 dias/)).toBeTruthy();
	});

	it("parar é a ação principal; outro quiz é só um convite", async () => {
		const onBack = jest.fn();
		await open({ onBack });
		await act(async () => {
			fireEvent.press(screen.getByText("Fazer mais um: Redes"));
		});
		expect(mockReplace).toHaveBeenCalledWith("/quiz?classSessionId=redes");
		await act(async () => {
			fireEvent.press(screen.getByText("Parar por aqui"));
		});
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	it("não convida quem já fez três no dia", async () => {
		await open({ doneToday: 3 });
		expect(screen.queryByText(/Fazer mais um/)).toBeNull();
	});

	it("sem resultado recente, mostra só a saída", async () => {
		jest
			.spyOn(trpc.review.overview, "query")
			.mockResolvedValue({ items: [], doneToday: 0 });
		await render(
			<SafeAreaProvider>
				<Provider>
					<QuizResultadoScreen />
				</Provider>
			</SafeAreaProvider>,
		);
		expect(screen.getByText("Nenhum resultado recente")).toBeTruthy();
	});
});
