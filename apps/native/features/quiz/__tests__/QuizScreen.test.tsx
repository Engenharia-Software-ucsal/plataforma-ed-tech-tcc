import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QuizScreen } from "@/features/quiz/QuizScreen";
import { learningPreferencesAtom } from "@/state/learning";
import type { Condition, Supports } from "@/state/learning-profile";

function renderScreen(
	overrides: Partial<Supports> = {},
	conditions: Condition[] = [],
) {
	const store = createStore();
	store.set(learningPreferencesAtom, { overrides, conditions });
	return render(
		<SafeAreaProvider>
			<Provider store={store}>
				<QuizScreen quizId="mock-quiz-1" />
			</Provider>
		</SafeAreaProvider>,
	);
}

describe("QuizScreen", () => {
	it("renders the first question and its options once the quiz loads", async () => {
		await renderScreen();
		await waitFor(() =>
			expect(
				screen.getByText(
					"Qual princípio SOLID afirma que uma classe deve ter apenas um motivo para mudar?",
				),
			).toBeTruthy(),
		);
		expect(screen.getByText("Single Responsibility Principle")).toBeTruthy();
		expect(screen.getByText("Fonte: Slides SOLID.pdf")).toBeTruthy();
	});

	const press = (label: string) =>
		act(async () => {
			fireEvent.press(screen.getByText(label));
		});
	const RIGHT = "Single Responsibility Principle";

	it("só confere depois da alternativa e da certeza, e aí mostra o porquê", async () => {
		await renderScreen();
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());

		await press(RIGHT);
		await press("Conferir");
		expect(screen.queryByText("Por quê")).toBeNull();

		await press("Acho que sim");
		await press("Conferir");
		expect(screen.getByText(/Isso: /)).toBeTruthy();
		expect(screen.getByText(/Pode confiar mais/)).toBeTruthy();
		expect(screen.getByText("Por quê")).toBeTruthy();
		expect(screen.queryByText("Quanta certeza você tem?")).toBeNull();

		await press("Próxima pergunta");
		expect(screen.getByText(/Qual padrão evita chamadas/)).toBeTruthy();
		expect(screen.getByText("Pergunta 2 de 2")).toBeTruthy();
	});

	it("erro com certeza mostra a resposta certa e o que foi marcado", async () => {
		await renderScreen();
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		await press("Open/Closed Principle");
		await press("Tenho certeza");
		await press("Conferir");
		expect(screen.getByText(/A resposta é: /)).toBeTruthy();
		expect(screen.getByText(/Você marcou: /)).toBeTruthy();
		expect(screen.getByText(/Esta é a que mais vale rever/)).toBeTruthy();
	});

	it("quem pediu vê antes o que vai acontecer", async () => {
		await renderScreen({ previewFirst: true });
		await waitFor(() =>
			expect(screen.getByText("O que vai acontecer")).toBeTruthy(),
		);
		expect(screen.getByText(/São 2 perguntas/)).toBeTruthy();
		expect(screen.getByText("Fonte: Slides SOLID.pdf")).toBeTruthy();
		expect(screen.queryByText(RIGHT)).toBeNull();
		await press("Começar");
		expect(screen.getByText(RIGHT)).toBeTruthy();
	});

	it("enquanto o aluno explica, só há uma ação em destaque", async () => {
		await renderScreen();
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		await press(RIGHT);
		await press("Chutei");
		await press("Conferir");
		await press("Explicar com minhas palavras");
		expect(screen.queryByText("Próxima pergunta")).toBeNull();
		await press("Deixar para lá");
		expect(screen.getByText("Próxima pergunta")).toBeTruthy();
	});

	it("quem trava pode ver a resposta sem escolher nada", async () => {
		await renderScreen();
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		await act(async () => {
			fireEvent.press(screen.getByTestId("quiz-travei"));
		});
		expect(screen.getByText(/A resposta é: /)).toBeTruthy();
		expect(screen.getByText(/Tudo bem travar/)).toBeTruthy();
	});

	it("modo padrão: tudo de uma vez, sem apoio nenhum", async () => {
		await renderScreen();
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		expect(screen.getAllByRole("radio")).toHaveLength(4 + 3);
		expect(screen.getByText("Conferir")).toBeTruthy();
		expect(screen.queryByTestId("quiz-rascunho")).toBeNull();
	});

	it("TDAH: três alternativas e a certeza só depois da resposta", async () => {
		await renderScreen({}, ["tdah"]);
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		expect(screen.getAllByRole("radio")).toHaveLength(3);
		expect(screen.queryByText("Conferir")).toBeNull();

		await press(RIGHT);
		await press("Tenho certeza");
		await press("Conferir");
		expect(screen.getByText(/Isso: /)).toBeTruthy();
	});

	it("autismo: mostra antes o que acontece e explica cada escolha", async () => {
		await renderScreen({}, ["autismo"]);
		await waitFor(() =>
			expect(screen.getByText("O que vai acontecer")).toBeTruthy(),
		);
		expect(screen.getByText(/você marca 1 de 4 respostas/)).toBeTruthy();
		await press("Começar");
		expect(screen.getByText("Não sabia. Escolhi uma.")).toBeTruthy();
	});

	it("discalculia: o rascunho de uma pergunta não passa para a outra", async () => {
		await renderScreen({ previewFirst: false }, ["discalculia"]);
		await waitFor(() => expect(screen.getByText(RIGHT)).toBeTruthy());
		await act(async () => {
			fireEvent.changeText(screen.getByTestId("quiz-rascunho"), "2 + 2");
		});
		await press(RIGHT);
		await press("Chutei");
		await press("Conferir");
		expect(screen.queryByTestId("quiz-rascunho")).toBeNull();
		await press("Próxima pergunta");
		expect(screen.getByTestId("quiz-rascunho").props.value).toBe("");
	});
});
