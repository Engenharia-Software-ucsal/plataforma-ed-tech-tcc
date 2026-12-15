import {
	act,
	fireEvent,
	render,
	renderHook,
	screen,
	waitFor,
} from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QuizScreen } from "@/features/quiz/QuizScreen";
import { useQuizViewModel } from "@/features/quiz/quiz.viewmodel";
import { easiestFirst, reorderRemaining } from "@/features/quiz/quiz-path";
import { learningPreferencesAtom } from "@/state/learning";
import type { Condition } from "@/state/learning-profile";
import { type QuizDifficulty, type TrpcQuizQuestion, trpc } from "@/utils/trpc";

const q = (id: string, difficulty?: QuizDifficulty): TrpcQuizQuestion => ({
	id,
	topic: "t",
	text: `Pergunta ${id}`,
	explanation: "e",
	difficulty,
	hint: `Pista ${id}`,
	options: [
		{ id: "certa", text: "Certa", correct: true },
		{ id: "errada", text: "Errada", correct: false },
	],
});
const FIVE = [
	q("d", "dificil"),
	q("m1", "medio"),
	q("f", "facil"),
	q("m2"),
	q("m3", "medio"),
];
const ids = (list: TrpcQuizQuestion[]) => list.map((x) => x.id);

describe("caminho do quiz", () => {
	it("ordena do mais fácil ao mais difícil; sem nível vale médio", () => {
		expect(ids(easiestFirst(FIVE))).toEqual(["f", "m1", "m2", "m3", "d"]);
	});

	it("escolhe a próxima pela última resposta, sem perder nem repetir pergunta", () => {
		const path = easiestFirst(FIVE);
		expect(reorderRemaining(path, 1, "sabia")[2]?.id).toBe("d");
		expect(reorderRemaining(path, 1, "chutou")[2]?.id).toBe("m2");
		expect(reorderRemaining(path, 1, "errou")[2]?.id).toBe("m2");
		expect(ids(reorderRemaining(path, 1, "sabia")).sort()).toEqual(
			ids(path).sort(),
		);
		expect(reorderRemaining(path, 4, "sabia")).toEqual(path);
	});

	function setup(conditions: Condition[]) {
		const store = createStore();
		store.set(learningPreferencesAtom, { conditions, overrides: {} });
		jest.spyOn(trpc.quiz.getById, "query").mockResolvedValue({
			id: "z",
			classSessionId: "a",
			difficulty: "medio",
			questionsJson: FIVE,
		});
		return function Wrapper({ children }: { children: ReactNode }) {
			return (
				<SafeAreaProvider>
					<Provider store={store}>{children}</Provider>
				</SafeAreaProvider>
			);
		};
	}
	afterEach(() => jest.restoreAllMocks());

	async function pathOf(conditions: Condition[]) {
		const { result } = await renderHook(
			() => useQuizViewModel({ quizId: "z" }),
			{ wrapper: setup(conditions) },
		);
		await waitFor(() => expect(result.current.status).toBe("ready"));
		const seen: string[] = [];
		for (let i = 0; i < 5; i++) {
			seen.push(result.current.question?.id as string);
			if (i === 4) break;
			await act(async () => {
				result.current.selectOption("certa");
				result.current.setCertainty("certeza");
			});
			await act(async () => result.current.check());
			await act(async () => {
				await result.current.goNext();
			});
		}
		return seen;
	}

	it("modo padrão: quem acerta chega logo ao desafio", async () => {
		expect(await pathOf([])).toEqual(["f", "m1", "d", "m2", "m3"]);
	});

	it("com o apoio ligado, a ordem é fixa e o desafio fica para o fim", async () => {
		expect(await pathOf(["autismo"])).toEqual(["f", "m1", "m2", "m3", "d"]);
	});

	it("a dica só aparece para quem ligou o apoio, e só abre a pedido", async () => {
		const Standard = setup([]);
		const view = await render(<QuizScreen quizId="z" />, { wrapper: Standard });
		await waitFor(() => expect(screen.getByText("Pergunta f")).toBeTruthy());
		expect(screen.queryByTestId("quiz-dica")).toBeNull();
		await view.unmount();

		await render(<QuizScreen quizId="z" />, { wrapper: setup(["tdah"]) });
		await waitFor(() => expect(screen.getByTestId("quiz-dica")).toBeTruthy());
		expect(screen.queryByText("Pista f")).toBeNull();
		await act(async () => {
			fireEvent.press(screen.getByTestId("quiz-dica"));
		});
		expect(screen.getByText("Pista f")).toBeTruthy();
	});
});
