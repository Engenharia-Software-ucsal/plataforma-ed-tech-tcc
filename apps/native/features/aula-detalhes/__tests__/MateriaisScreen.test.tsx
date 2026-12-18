import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type { ClassroomFile } from "@/features/aula-detalhes/aulaDetalhes.model";
import { MateriaisScreen } from "@/features/aula-detalhes/MateriaisScreen";
import { quizSourcesSummary } from "@/features/aula-detalhes/materiais";
import { classDetailsMapAtom, deadlinesAtom } from "@/state/classroom";
import { SAMPLE_DETAILS } from "@/test-utils/classroom-fixtures";
import { createSyncedStore } from "@/test-utils/classroom-store";
import { type IngestionStatus, trpc } from "@/utils/trpc";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
	useRouter: () => ({ push: mockPush, back: jest.fn() }),
	useLocalSearchParams: () => ({ id: "aula-eng-soft-04" }),
}));

const pdf = (id: string): ClassroomFile => ({
	id,
	name: `${id}.pdf`,
	materialType: "pdf",
	fileUrl: `https://drive.google.com/${id}`,
});
const reading = (
	id: string,
	status: IngestionStatus,
	reason: "scanned" | null = null,
) => ({ id, title: id, status, reason });

const press = (id: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(id));
	});

async function renderScreen(files: ClassroomFile[]) {
	const store = createSyncedStore();
	store.set(classDetailsMapAtom, {
		[SAMPLE_DETAILS.id]: { ...SAMPLE_DETAILS, files },
	});
	store.set(deadlinesAtom, [
		{
			id: "cw-1",
			classSessionId: SAMPLE_DETAILS.id,
			title: "Lista 1",
			url: "https://classroom.google.com",
			dueAt: new Date(2099, 0, 10, 23, 59).toISOString(),
			submitted: null,
		},
		{
			id: "cw-2",
			classSessionId: SAMPLE_DETAILS.id,
			title: "Lista 2",
			url: "https://classroom.google.com",
			dueAt: new Date(2099, 0, 10, 23, 59).toISOString(),
			submitted: true,
		},
	]);
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<MateriaisScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

describe("MateriaisScreen", () => {
	afterEach(() => {
		jest.restoreAllMocks();
		mockPush.mockClear();
	});

	it("separa por tipo, com o prazo das atividades, e abre o material", async () => {
		const open = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(true);
		await renderScreen([
			{
				id: "v",
				name: "Aula gravada",
				materialType: "video",
				fileUrl: "https://youtu.be/1",
			},
			{
				id: "a1",
				name: "Lista 1",
				materialType: "assignment",
				googleMaterialId: "cw-1",
			},
			{
				id: "a2",
				name: "Lista 2",
				materialType: "assignment",
				googleMaterialId: "cw-2",
			},
			{
				id: "a3",
				name: "Lista 3",
				materialType: "assignment",
				googleMaterialId: "cw-3",
			},
		]);
		expect(screen.getByText("Atividades")).toBeTruthy();
		expect(screen.getByText("Vídeos e links")).toBeTruthy();
		expect(screen.queryByText("Arquivos")).toBeNull();
		expect(screen.getByText(/Entregar até .*10\/01, 23:59/)).toBeTruthy();
		expect(screen.getByText("Já entregue")).toBeTruthy();
		expect(screen.getByText("Atividade")).toBeTruthy();
		expect(screen.queryByText("Quiz")).toBeNull();

		await press("file-row-v");
		expect(open).toHaveBeenCalledWith("https://youtu.be/1");
	});

	it("oferece quiz só do arquivo lido e nova leitura do que falhou", async () => {
		jest.spyOn(trpc.materials.ingestionStatus, "query").mockResolvedValue({
			totalPdfs: 4,
			counts: { ready: 1, failed: 1, unsupported: 1 },
			materials: [
				reading("pronto", "ready"),
				reading("falhou", "failed"),
				reading("foto", "unsupported", "scanned"),
			],
		});
		const retry = jest.spyOn(trpc.materials.startIngestion, "mutate");
		await renderScreen([pdf("pronto"), pdf("falhou"), pdf("foto")]);

		expect(screen.getByText("PDF · sem quiz: páginas escaneadas")).toBeTruthy();
		expect(screen.queryByTestId("quiz-source-foto")).toBeNull();

		await press("quiz-source-pronto");
		expect(mockPush).toHaveBeenCalledWith(
			"/quiz?classSessionId=aula-eng-soft-04&materialId=pronto",
		);
		await press("quiz-source-falhou");
		expect(retry).toHaveBeenCalledWith({ classSessionId: "aula-eng-soft-04" });
		expect(mockPush).toHaveBeenCalledTimes(1);
	});

	it("sem nada publicado, explica", async () => {
		await renderScreen([]);
		expect(screen.getByText("Nada publicado ainda")).toBeTruthy();
	});
});

describe("quizSourcesSummary", () => {
	const item = (status?: IngestionStatus) => ({
		name: "A.pdf",
		reading: status && { status },
	});

	it("libera com um PDF pronto e avisa dos que faltam", () => {
		expect(
			quizSourcesSummary([item("ready"), item("pending"), item("processing")]),
		).toEqual({
			ready: true,
			message: "As perguntas vêm de A.pdf. Mais 2 estão sendo lidos.",
		});
		expect(quizSourcesSummary([item(), item("ready")]).message).toBe(
			"As perguntas vêm de 2 documentos desta aula.",
		);
	});

	it("não libera enquanto lê nem quando nada pôde ser lido", () => {
		expect(quizSourcesSummary([item("pending")])).toMatchObject({
			ready: false,
			message: expect.stringContaining("ainda está lendo"),
		});
		expect(quizSourcesSummary([item("unsupported")])).toMatchObject({
			ready: false,
			message: expect.stringContaining("Não deu para ler"),
		});
	});
});
