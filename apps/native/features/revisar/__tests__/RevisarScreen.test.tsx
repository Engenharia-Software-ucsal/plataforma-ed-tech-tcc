import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RevisarScreen } from "@/features/revisar/RevisarScreen";
import {
	type ReviewItem,
	returnLabel,
	reviewReason,
} from "@/features/revisar/revisar.model";
import { dueItem, newItem, scheduledItem } from "@/test-utils/review-fixtures";
import { trpc } from "@/utils/trpc";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
	useRouter: () => ({ push: mockPush }),
	useFocusEffect: (effect: () => void) =>
		require("react").useEffect(effect, [effect]),
}));

async function open(items: ReviewItem[], doneToday = 0) {
	jest
		.spyOn(trpc.review.overview, "query")
		.mockResolvedValue({ items, doneToday });
	await render(
		<SafeAreaProvider>
			<Provider>
				<RevisarScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

afterEach(() => jest.restoreAllMocks());

describe("RevisarScreen", () => {
	it("mostra no máximo três quizzes, só um em destaque, e o que volta depois", async () => {
		await open([
			dueItem,
			newItem("redes", "Redes"),
			newItem("ia", "IA"),
			newItem("so", "Sistemas Operacionais"),
			scheduledItem,
		]);
		expect(screen.getByText(/Hoje: 3/)).toBeTruthy();
		expect(screen.getAllByText("Comece por aqui")).toHaveLength(1);
		expect(screen.queryByText("Sistemas Operacionais")).toBeNull();
		expect(screen.getByText("Mais 1 aula fica para outro dia.")).toBeTruthy();
		expect(screen.getByText("Volta em 3 dias")).toBeTruthy();

		await act(async () => {
			fireEvent.press(screen.getByTestId("review-redes"));
		});
		expect(mockPush).toHaveBeenCalledWith("/quiz?classSessionId=redes");
	});

	it("depois de três no dia, não empurra mais nenhum", async () => {
		await open([dueItem, scheduledItem], 3);
		expect(screen.getByText("Por hoje está feito")).toBeTruthy();
		expect(screen.queryByText("Comece por aqui")).toBeNull();
	});

	it("explica quando não há nada para hoje e quando ainda não há revisões", async () => {
		await open([scheduledItem]);
		expect(screen.getByText("Nada para revisar hoje")).toBeTruthy();
		await act(async () => {
			screen.unmount();
		});
		await open([]);
		expect(screen.getByText("Suas revisões aparecem aqui")).toBeTruthy();
	});
});

describe("textos da revisão", () => {
	it("diz por que a aula foi sugerida", () => {
		expect(reviewReason(newItem("x", "X"))).toBe("Primeiro quiz desta aula");
		expect(
			reviewReason({
				...dueItem,
				last: { correct: 5, total: 5, daysAgo: 1, topicsToReview: [] },
			}),
		).toBe("Você acertou 5 de 5 ontem");
	});

	it("diz quando a aula volta", () => {
		expect(returnLabel(1)).toBe("Volta amanhã");
		expect(returnLabel(7)).toBe("Volta em 7 dias");
	});
});
