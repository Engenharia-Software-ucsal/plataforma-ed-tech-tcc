import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DocumentosScreen } from "@/features/aula-detalhes/DocumentosScreen";
import { documentsSummary } from "@/features/aula-detalhes/documentos";
import { classDetailsMapAtom } from "@/state/classroom";
import { SAMPLE_DETAILS } from "@/test-utils/classroom-fixtures";
import { createSyncedStore } from "@/test-utils/classroom-store";
import { type IngestionReason, type IngestionStatus, trpc } from "@/utils/trpc";

jest.mock("expo-router", () => ({
	useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
	useLocalSearchParams: () => ({ id: "aula-eng-soft-04" }),
}));

const READINGS: Array<[string, IngestionStatus, IngestionReason | null]> = [
	["a", "ready", null],
	["b", "processing", null],
	["c", "failed", "ai_limit"],
	["d", "unsupported", "scanned"],
];

async function renderScreen(ids: string[]) {
	const store = createSyncedStore();
	store.set(classDetailsMapAtom, {
		[SAMPLE_DETAILS.id]: {
			...SAMPLE_DETAILS,
			files: [
				...ids.map((id) => ({
					id,
					name: `${id}.pdf`,
					materialType: "pdf",
					fileUrl: "https://drive.google.com",
				})),
				{
					id: "atividade",
					name: "Boa tarde, pessoal!",
					materialType: "assignment",
					fileUrl: "https://classroom.google.com",
				},
			],
		},
	});
	jest.spyOn(trpc.materials.ingestionStatus, "query").mockResolvedValue({
		totalPdfs: ids.length,
		counts: {},
		materials: READINGS.filter(([id]) => ids.includes(id)).map(
			([id, status, reason]) => ({ id, title: id, status, reason }),
		),
	});
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<DocumentosScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

describe("DocumentosScreen", () => {
	afterEach(() => jest.restoreAllMocks());

	it("separa o que foi lido, o que está na fila e o que falhou, com o motivo", async () => {
		await renderScreen(["a", "b", "c", "d"]);
		expect(
			screen.getByText("1 de 4 prontos · 1 na fila · 2 não deram certo"),
		).toBeTruthy();
		expect(screen.getByText("Prontos para quiz (1)")).toBeTruthy();
		expect(screen.getByText("Lendo agora")).toBeTruthy();
		expect(screen.getByText(/O arquivo não tem problema/)).toBeTruthy();
		expect(screen.getByText(/escaneadas/)).toBeTruthy();
		// Aviso e atividade não são documento.
		expect(screen.queryByText("Boa tarde, pessoal!")).toBeNull();
	});

	it("tenta ler de novo e avisa se o pedido não saiu", async () => {
		await renderScreen(["c"]);
		const start = jest
			.spyOn(trpc.materials.startIngestion, "mutate")
			.mockRejectedValueOnce(new Error("offline"));
		await act(async () => {
			fireEvent.press(screen.getByTestId("documentos-tentar"));
		});
		expect(start).toHaveBeenCalledWith({ classSessionId: SAMPLE_DETAILS.id });
		expect(screen.getByText(/Não foi possível pedir a leitura/)).toBeTruthy();
	});

	it("não oferece tentar de novo quando não adianta", async () => {
		await renderScreen(["a", "d"]);
		expect(screen.queryByTestId("documentos-tentar")).toBeNull();
	});

	it("sem documento, explica o que vai aparecer", async () => {
		await renderScreen([]);
		expect(screen.getByText("Nenhum documento ainda")).toBeTruthy();
	});

	it("o resumo espera a resposta do servidor", () => {
		expect(documentsSummary([{ id: "a", name: "a.pdf" }])).toBe(
			"Consultando a leitura…",
		);
	});
});
