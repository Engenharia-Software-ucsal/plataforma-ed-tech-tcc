import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { QuizLengthPicker } from "@/features/quiz/QuizLengthPicker";
import { clearDevicePreferencesAtomAction } from "@/state/device-preferences";
import { learningPreferencesAtom } from "@/state/learning";
import { quizLengthAtom } from "@/state/quiz-length";

async function renderPicker() {
	const store = createStore();
	await store.set(clearDevicePreferencesAtomAction);
	await render(
		<Provider store={store}>
			<QuizLengthPicker />
		</Provider>,
	);
	return store;
}

describe("QuizLengthPicker", () => {
	it("começa em 5 e sugere 3 para quem ativa um quiz por vez", async () => {
		const store = await renderPicker();
		expect(store.get(quizLengthAtom)).toBe(5);

		await act(async () => {
			store.set(learningPreferencesAtom, { overrides: { oneAtATime: true } });
		});
		expect(store.get(quizLengthAtom)).toBe(3);
		expect(screen.getByText(/Sugerimos 3/)).toBeTruthy();
	});

	it("a escolha do aluno vale mais que a sugestão e some ao sair da conta", async () => {
		const store = await renderPicker();
		await act(async () => {
			fireEvent.press(screen.getByTestId("perguntas-10"));
		});
		await act(async () => {
			store.set(learningPreferencesAtom, { overrides: { oneAtATime: true } });
		});
		expect(store.get(quizLengthAtom)).toBe(10);
		expect(screen.queryByText(/Sugerimos 3/)).toBeNull();

		await act(async () => {
			await store.set(clearDevicePreferencesAtomAction);
		});
		expect(store.get(quizLengthAtom)).toBe(5);
	});
});
