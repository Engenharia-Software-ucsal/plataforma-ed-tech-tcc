import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { ReadAloudButton } from "@/components/molecules/ReadAloudButton";
import { splitForSpeech } from "@/hooks/useReadAloud";
import { learningPreferencesAtom } from "@/state/learning";

const mockSpeak = jest.fn();
const mockStop = jest.fn(async () => {});
jest.mock("expo", () => ({
	...jest.requireActual("expo"),
	requireOptionalNativeModule: () => ({}),
}));
jest.mock("expo-speech", () => ({
	maxSpeechInputLength: 4000,
	speak: (...args: unknown[]) => mockSpeak(...args),
	stop: () => mockStop(),
}));

function open(readAloud: boolean) {
	const store = createStore();
	store.set(learningPreferencesAtom, { overrides: { readAloud } });
	return render(
		<Provider store={store}>
			<ReadAloudButton text="O que é um índice?" />
		</Provider>,
	);
}
const press = () =>
	act(async () => {
		fireEvent.press(screen.getByTestId("ouvir"));
	});

beforeEach(() => jest.clearAllMocks());

it("só aparece para quem ligou o apoio", async () => {
	await open(false);
	expect(screen.queryByTestId("ouvir")).toBeNull();
});

it("lê em português, volta ao normal no fim e para ao sair", async () => {
	const view = await open(true);
	await press();
	expect(mockSpeak).toHaveBeenCalledWith(
		"O que é um índice?",
		expect.objectContaining({ language: "pt-BR" }),
	);
	expect(screen.getByText("Parar de ouvir")).toBeTruthy();
	await act(async () => mockSpeak.mock.calls[0][1].onDone());
	expect(screen.getByText("Ouvir")).toBeTruthy();

	mockStop.mockClear();
	await act(async () => {
		view.unmount();
	});
	expect(mockStop).toHaveBeenCalled();
});

it("divide textos longos sem perder nada", () => {
	const text = `${"Uma frase curta. ".repeat(30)}${"x".repeat(120)}`;
	const parts = splitForSpeech(text, 50);
	expect(parts.join("")).toBe(text);
	expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(50);
});
