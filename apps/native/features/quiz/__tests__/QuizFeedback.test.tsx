import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { QuizFeedback } from "@/features/quiz/QuizFeedback";
import { TrpcClientError, trpc } from "@/utils/trpc";

const question = {
	id: "q1",
	topic: "SOLID",
	text: "Pergunta?",
	options: [{ id: "a", text: "Certa", correct: true }],
	explanation: "Porque sim.",
	sourceExcerpt: "Trecho longo da aula",
};

it("trecho do material: aberto por padrão, fechado para quem pediu", async () => {
	const props = { question, selectedOptionId: "a", certainty: null };
	const view = await render(<QuizFeedback {...props} />);
	expect(screen.getByText(/Trecho longo/)).toBeTruthy();
	await view.unmount();

	await render(<QuizFeedback {...props} collapseExcerpt />);
	expect(screen.queryByText(/Trecho longo/)).toBeNull();
	await act(async () => {
		fireEvent.press(screen.getByText("Ver o trecho do material"));
	});
	expect(screen.getByText(/Trecho longo/)).toBeTruthy();
});

describe("fonte da pergunta", () => {
	const source = {
		materialId: "m1",
		title: "Slides SOLID.pdf",
		url: "https://drive.google.com/file/d/m1",
	};

	it("mostra o documento e abre, mesmo com o trecho fechado", async () => {
		const open = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(true);
		await render(
			<QuizFeedback
				question={{ ...question, source }}
				selectedOptionId="a"
				certainty={null}
				collapseExcerpt
			/>,
		);
		expect(screen.getByText("Fonte: Slides SOLID.pdf")).toBeTruthy();
		await act(async () => {
			fireEvent.press(screen.getByTestId("abrir-fonte"));
		});
		expect(open).toHaveBeenCalledWith(source.url);
	});

	it("sem fonte confirmada, não inventa uma", async () => {
		await render(
			<QuizFeedback
				question={{ ...question, source: null }}
				selectedOptionId="a"
				certainty={null}
			/>,
		);
		expect(screen.queryByText(/Fonte:/)).toBeNull();
		expect(screen.queryByTestId("abrir-fonte")).toBeNull();
		expect(screen.getByText(/Trecho longo/)).toBeTruthy();
	});
});

describe("explicar com as próprias palavras", () => {
	const press = (label: string) =>
		act(async () => {
			fireEvent.press(screen.getByText(label));
		});
	async function write(text: string) {
		await render(
			<QuizFeedback
				quizId="quiz"
				question={question}
				selectedOptionId="a"
				certainty={null}
			/>,
		);
		await press("Explicar com minhas palavras");
		await act(async () => {
			fireEvent.changeText(screen.getByTestId("explicacao-texto"), text);
		});
	}
	afterEach(() => jest.restoreAllMocks());

	it("esconde o porquê enquanto o aluno escreve e mostra o que faltou depois", async () => {
		const spy = jest.spyOn(trpc.quiz.reviewExplanation, "mutate");
		await write("  Porque a classe faz uma coisa só.  ");
		expect(screen.queryByText("Porque sim.")).toBeNull();
		expect(screen.queryByText(/Trecho longo/)).toBeNull();

		await press("Comparar com o material");
		expect(spy).toHaveBeenCalledWith({
			quizId: "quiz",
			questionId: "q1",
			text: "Porque a classe faz uma coisa só.",
		});
		expect(screen.getByText("Está no caminho")).toBeTruthy();
		expect(screen.getByText(/Para completar: /)).toBeTruthy();
		expect(screen.getByText("Porque sim.")).toBeTruthy();
	});

	it("texto curto demais não é enviado", async () => {
		const spy = jest.spyOn(trpc.quiz.reviewExplanation, "mutate");
		await write("sei lá");
		await press("Comparar com o material");
		expect(spy).not.toHaveBeenCalled();
		await press("Deixar para lá");
		expect(screen.getByText("Porque sim.")).toBeTruthy();
	});

	it("sem a IA, o texto continua na tela e o aluno compara sozinho", async () => {
		jest
			.spyOn(trpc.quiz.reviewExplanation, "mutate")
			.mockRejectedValue(new TrpcClientError("fora"));
		await write("Porque a classe faz uma coisa só.");
		await press("Comparar com o material");
		expect(screen.getByText("Compare você mesmo")).toBeTruthy();
		expect(screen.getByText("Porque a classe faz uma coisa só.")).toBeTruthy();
	});
});
