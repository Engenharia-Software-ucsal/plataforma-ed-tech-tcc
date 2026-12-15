import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { DictationButton } from "@/components/molecules/DictationButton";
import { appendSpoken } from "@/hooks/useDictation";

const mockListeners = new Map<string, (event: unknown) => void>();
const mockRecognizer = {
	isRecognitionAvailable: jest.fn(() => true),
	requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
	start: jest.fn(),
	stop: jest.fn(),
	abort: jest.fn(),
	addListener: (name: string, listener: (event: unknown) => void) => {
		mockListeners.set(name, listener);
		return { remove: () => mockListeners.delete(name) };
	},
};
jest.mock("expo", () => ({
	...jest.requireActual("expo"),
	requireOptionalNativeModule: () => ({
		isRecognitionAvailable: () => mockRecognizer.isRecognitionAvailable(),
		requestPermissionsAsync: () => mockRecognizer.requestPermissionsAsync(),
		start: (options: unknown) => mockRecognizer.start(options),
		stop: () => mockRecognizer.stop(),
		abort: () => mockRecognizer.abort(),
		addListener: (name: string, listener: (event: unknown) => void) =>
			mockRecognizer.addListener(name, listener),
	}),
}));

const emit = (name: string, event: unknown) =>
	act(async () => mockListeners.get(name)?.(event));
const press = () =>
	act(async () => {
		fireEvent.press(screen.getByTestId("ditado"));
	});

afterEach(() => jest.clearAllMocks());

it("só entrega o trecho final e para de ouvir ao sair da tela", async () => {
	const onText = jest.fn();
	const view = await render(<DictationButton onText={onText} />);
	expect(mockRecognizer.requestPermissionsAsync).not.toHaveBeenCalled();
	await press();
	expect(mockRecognizer.start).toHaveBeenCalledWith(
		expect.objectContaining({ lang: "pt-BR" }),
	);

	await emit("result", { isFinal: false, results: [{ transcript: "a cla" }] });
	expect(screen.getByText("a cla")).toBeTruthy();
	expect(onText).not.toHaveBeenCalled();
	await emit("result", {
		isFinal: true,
		results: [{ transcript: "a classe" }],
	});
	expect(onText).toHaveBeenCalledWith("a classe");

	await view.unmount();
	expect(mockRecognizer.abort).toHaveBeenCalled();
	expect(mockListeners.size).toBe(0);
});

it("microfone negado: explica e não começa", async () => {
	mockRecognizer.requestPermissionsAsync.mockResolvedValueOnce({
		granted: false,
	});
	await render(<DictationButton onText={jest.fn()} />);
	await press();
	expect(mockRecognizer.start).not.toHaveBeenCalled();
	expect(screen.getByText(/Libere o microfone/)).toBeTruthy();
});

it("não aparece em celular sem reconhecimento de voz", async () => {
	mockRecognizer.isRecognitionAvailable.mockReturnValue(false);
	await render(<DictationButton onText={jest.fn()} />);
	expect(screen.queryByTestId("ditado")).toBeNull();
});

it("junta a fala ao texto sem grudar palavras", () => {
	expect(appendSpoken("", "oi")).toBe("oi");
	expect(appendSpoken("antes", "depois")).toBe("antes depois");
	expect(appendSpoken("linha\n", "nova")).toBe("linha\nnova");
});
