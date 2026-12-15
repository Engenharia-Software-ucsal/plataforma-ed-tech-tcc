import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { MeuJeitoScreen } from "@/features/meu-jeito/MeuJeitoScreen";
import { learningPreferencesAtom, supportsAtom } from "@/state/learning";
import { energyAtom } from "@/state/review";

async function renderScreen() {
	const store = createStore();
	store.set(learningPreferencesAtom, null);
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<MeuJeitoScreen />
			</Provider>
		</SafeAreaProvider>,
	);
	return store;
}

describe("MeuJeitoScreen", () => {
	const tap = (id: string) =>
		act(async () => {
			fireEvent.press(screen.getByTestId(id));
		});
	const flip = (id: string, value: boolean) =>
		act(async () => {
			fireEvent(screen.getByTestId(id), "valueChange", value);
		});

	it("Sim abre as condições, e cada uma liga os próprios apoios", async () => {
		const store = await renderScreen();
		expect(screen.queryByTestId("condicao-tdah")).toBeNull();
		await tap("neurodivergente-sim");
		expect(Object.values(store.get(supportsAtom))).not.toContain(true);

		await tap("condicao-tdah");
		expect(screen.getByText("O que mudou para você")).toBeTruthy();
		expect(store.get(supportsAtom)).toMatchObject({
			stepByStep: true,
			fewerOptions: true,
			easyTouch: false,
		});

		await tap("condicao-dispraxia");
		expect(store.get(supportsAtom)).toMatchObject({
			stepByStep: true,
			easyTouch: true,
		});
	});

	it("o que o aluno desliga fica desligado, e dá para voltar à sugestão", async () => {
		const store = await renderScreen();
		await tap("neurodivergente-sim");
		await tap("condicao-tdah");
		await flip("apoio-fewerOptions", false);
		await tap("condicao-dislexia");
		expect(store.get(supportsAtom).fewerOptions).toBe(false);

		await tap("voltar-ao-sugerido");
		expect(store.get(supportsAtom).fewerOptions).toBe(true);
		expect(screen.queryByTestId("voltar-ao-sugerido")).toBeNull();
	});

	it("trocar para Não volta ao modo padrão", async () => {
		const store = await renderScreen();
		await tap("neurodivergente-sim");
		await tap("condicao-autismo");
		await tap("neurodivergente-nao");
		expect(store.get(learningPreferencesAtom).conditions).toEqual([]);
		expect(Object.values(store.get(supportsAtom))).not.toContain(true);
		expect(screen.getByText(/funciona no modo padrão/)).toBeTruthy();
	});

	it("tocar de novo na resposta marcada a apaga", async () => {
		const store = await renderScreen();
		for (const expected of ["nao", null]) {
			await act(async () => {
				fireEvent.press(screen.getByTestId("neurodivergente-nao"));
			});
			expect(store.get(learningPreferencesAtom).neurodivergent).toBe(expected);
		}
	});

	it("um quiz por vez muda a sugestão do dia, mas a escolha do aluno vale mais", async () => {
		const store = await renderScreen();
		expect(store.get(energyAtom)).toBe("Média");
		await tap("ver-apoios");
		await act(async () => {
			fireEvent(screen.getByTestId("apoio-oneAtATime"), "valueChange", true);
		});
		expect(store.get(energyAtom)).toBe("Baixa");
		await act(async () => store.set(energyAtom, "Alta"));
		expect(store.get(energyAtom)).toBe("Alta");
	});
});
