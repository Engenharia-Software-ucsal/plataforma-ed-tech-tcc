import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RankingScreen } from "@/features/ranking/RankingScreen";
import { classSessionsAtom } from "@/state/classroom";
import { rankingViewAtom } from "@/state/ranking";
import { SAMPLE_SESSIONS } from "@/test-utils/classroom-fixtures";
import { TrpcClientError, trpc } from "@/utils/trpc";

async function renderScreen() {
	const store = createStore();
	store.set(rankingViewAtom, null);
	store.set(classSessionsAtom, SAMPLE_SESSIONS);
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<RankingScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

const press = (testID: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(testID));
	});
const checked = (testID: string) =>
	screen.getByTestId(testID).props.accessibilityState.checked;

afterEach(() => jest.restoreAllMocks());

describe("RankingScreen", () => {
	it("começa sem aparecer e sem mostrar o ranking", async () => {
		const byClass = jest.spyOn(trpc.ranking.byClass, "query");
		await renderScreen();
		expect(checked("ranking-hidden")).toBe(true);
		expect(byClass).not.toHaveBeenCalled();
	});

	it("aparecer com apelido usa o apelido sorteado, e dá para sortear outro", async () => {
		await renderScreen();
		await press("ranking-nickname");
		expect(screen.getByText("Você aparece como Raposa 7.")).toBeTruthy();
		await press("ranking-novo-apelido");
		expect(screen.getByText("Você aparece como Tucano 9.")).toBeTruthy();
	});

	it("se não salvar, mantém a escolha anterior e avisa", async () => {
		jest
			.spyOn(trpc.ranking.setPreference, "mutate")
			.mockRejectedValue(new TrpcClientError("sem rede"));
		await renderScreen();
		await press("ranking-name");
		expect(checked("ranking-hidden")).toBe(true);
		expect(screen.getByText(/Nada mudou/)).toBeTruthy();
	});

	it("ao ligar, mostra a turma e troca de aula", async () => {
		const byClass = jest
			.spyOn(trpc.ranking.byClass, "query")
			.mockResolvedValue([
				{ label: "Coruja 3", quizzes: 4, isMe: false },
				{ label: "Raposa 7", quizzes: 1, isMe: true },
			]);
		await renderScreen();
		await act(async () => {
			fireEvent(screen.getByTestId("ranking-ver"), "valueChange", true);
		});
		expect(screen.getByText("Raposa 7 (você)")).toBeTruthy();
		expect(screen.getByText("1 quiz")).toBeTruthy();

		await press("ranking-escolher-aula");
		// Aulas de semestres antigos não entram na lista.
		expect(screen.queryByText("Estrutura de Dados")).toBeNull();
		await act(async () => {
			fireEvent.press(screen.getByText("Banco de Dados II"));
		});
		expect(byClass).toHaveBeenLastCalledWith({ classSessionId: "class-bd2" });
	});
});
