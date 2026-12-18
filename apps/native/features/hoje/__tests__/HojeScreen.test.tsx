import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { HojeScreen } from "@/features/hoje/HojeScreen";
import type { ReviewItem } from "@/features/revisar/revisar.model";
import { dueItem, newItem, scheduledItem } from "@/test-utils/review-fixtures";
import { trpc } from "@/utils/trpc";

const mockPush = jest.fn();
const mockNavigate = jest.fn();
jest.mock("expo-router", () => ({
	useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
	useFocusEffect: (effect: () => void) =>
		require("react").useEffect(effect, [effect]),
}));

const ITEMS = [dueItem, newItem("redes", "Redes"), newItem("ia", "IA")];

async function open(items: ReviewItem[], doneToday = 0) {
	jest
		.spyOn(trpc.review.overview, "query")
		.mockResolvedValue({ items, doneToday });
	await render(
		<SafeAreaProvider>
			<Provider>
				<HojeScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

const press = (id: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(id));
	});

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe("HojeScreen", () => {
	it("destaca uma sugestão, diz por que e abre o quiz da aula", async () => {
		await open(ITEMS);
		expect(screen.getAllByText("Comece por aqui")).toHaveLength(1);
		expect(
			screen.getByText("Vale rever: Normalização e Transações"),
		).toBeTruthy();

		await press("review-bd-comecar");
		expect(mockPush).toHaveBeenCalledWith("/quiz?classSessionId=bd");
	});

	it("a energia muda quantos quizzes aparecem", async () => {
		await open(ITEMS);
		expect(screen.getByText("Redes")).toBeTruthy();
		expect(screen.queryByText("IA")).toBeNull();

		await press("filter-Baixa");
		expect(screen.queryByText("Redes")).toBeNull();
		expect(screen.getByText("Banco de Dados")).toBeTruthy();

		await press("filter-Alta");
		expect(screen.getByText("IA")).toBeTruthy();
	});

	it("depois de cumprir o combinado, para de sugerir e só oferece mais um", async () => {
		await open([dueItem, scheduledItem], 2);
		expect(screen.getByText("Por hoje está feito")).toBeTruthy();
		expect(screen.queryByText("Comece por aqui")).toBeNull();

		await act(async () => {
			fireEvent.press(screen.getByText("Quero fazer mais um"));
		});
		expect(mockPush).toHaveBeenCalledWith("/quiz?classSessionId=bd");
	});

	it("explica quando está tudo em dia e quando ainda não há nada", async () => {
		await open([scheduledItem]);
		expect(screen.getByText("Tudo em dia")).toBeTruthy();
		await act(async () => {
			screen.unmount();
		});

		await open([]);
		expect(screen.getByText("Ainda não há quiz para sugerir")).toBeTruthy();
	});

	it("sem resposta do servidor, avisa e deixa tentar de novo", async () => {
		await open([]);
		await act(async () => {
			screen.unmount();
		});
		const query = jest
			.spyOn(trpc.review.overview, "query")
			.mockRejectedValueOnce(new Error("offline"));
		await render(
			<SafeAreaProvider>
				<Provider>
					<HojeScreen />
				</Provider>
			</SafeAreaProvider>,
		);
		expect(screen.getByText("Não deu para carregar")).toBeTruthy();

		query.mockResolvedValue({
			items: [dueItem],
			doneToday: 0,
		});
		await act(async () => {
			fireEvent.press(screen.getByText("Tentar de novo"));
		});
		expect(screen.getByText("Banco de Dados")).toBeTruthy();
	});

	it("o convite para ajustar o app some quando o aluno dispensa", async () => {
		await open(ITEMS);
		await press("convite-ajustar");
		expect(mockPush).toHaveBeenCalledWith("/meu-jeito");
		await press("convite-agora-nao");
		expect(screen.queryByTestId("convite-ajustar")).toBeNull();
	});
});
