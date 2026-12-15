import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AulaDetalhesScreen } from "@/features/aula-detalhes/AulaDetalhesScreen";
import type { Deadline } from "@/features/hoje/deadlines";
import type { NoteSummary } from "@/features/notas/notas.model";
import { classDetailsMapAtom, deadlinesAtom } from "@/state/classroom";
import { SAMPLE_DETAILS } from "@/test-utils/classroom-fixtures";
import { createSyncedStore } from "@/test-utils/classroom-store";
import { trpc } from "@/utils/trpc";

const mockPush = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
	useRouter: () => ({
		push: mockPush,
		back: mockBack,
	}),
	useLocalSearchParams: () => ({ id: "aula-eng-soft-04" }),
}));

function renderScreen(store = createSyncedStore()) {
	return render(
		<SafeAreaProvider>
			<Provider store={store}>
				<AulaDetalhesScreen />
			</Provider>
		</SafeAreaProvider>,
	);
}

const press = (id: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(id));
	});

describe("AulaDetalhesScreen", () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it("mostra a matéria e volta", async () => {
		await renderScreen();
		expect(screen.getByText("Engenharia de Software")).toBeTruthy();
		await press("back-button");
		expect(mockBack).toHaveBeenCalledTimes(1);
	});

	it("avisa quando a aula não foi sincronizada, sem mostrar outra no lugar", async () => {
		await renderScreen(createStore());
		expect(screen.getByText(/Não encontramos esta aula/)).toBeTruthy();
		expect(screen.queryByText("Engenharia de Software")).toBeNull();
	});

	it("allows editing the class schedule and room locally", async () => {
		await renderScreen();

		await act(async () => {
			fireEvent.press(screen.getByTestId("edit-schedule-button"));
		});

		expect(screen.getByTestId("schedule-edit-modal")).toBeTruthy();

		await act(async () => {
			fireEvent.changeText(screen.getByTestId("input-start-time"), "19:00");
		});
		await act(async () => {
			fireEvent.changeText(screen.getByTestId("input-end-time"), "20:40");
		});
		await act(async () => {
			fireEvent.changeText(
				screen.getByTestId("input-room"),
				"Lab 104 · Bloco C",
			);
		});

		await act(async () => {
			fireEvent.press(screen.getByTestId("weekday-3"));
		});
		await act(async () => {
			fireEvent.press(screen.getByTestId("weekday-1"));
		});

		await act(async () => {
			fireEvent.press(screen.getByTestId("save-schedule-button"));
		});

		expect(screen.getByText("Seg e Qua, 19:00 às 20:40")).toBeTruthy();
		expect(screen.getByText("Lab 104 · Bloco C")).toBeTruthy();
	});

	it("recusa horário mal escrito e avisa quando não consegue salvar", async () => {
		await renderScreen();
		const spy = jest.spyOn(trpc.class.updateSchedule, "mutate");

		await press("edit-schedule-button");
		await act(async () => {
			fireEvent.changeText(
				screen.getByTestId("input-start-time"),
				"7 da noite",
			);
		});
		await press("save-schedule-button");
		expect(screen.getByText("Escreva os horários assim: 19:00")).toBeTruthy();
		expect(spy).not.toHaveBeenCalled();

		spy.mockRejectedValueOnce(new Error("offline"));
		await act(async () => {
			fireEvent.changeText(screen.getByTestId("input-start-time"), "19:00");
		});
		await press("save-schedule-button");
		expect(screen.getByText(/Não deu para salvar/)).toBeTruthy();
		expect(screen.getByTestId("schedule-edit-modal")).toBeTruthy();
		spy.mockRestore();
	});

	it("sem PDF explica por que não há quiz", async () => {
		const store = createSyncedStore();
		store.set(classDetailsMapAtom, {
			[SAMPLE_DETAILS.id]: { ...SAMPLE_DETAILS, files: [] },
		});
		await renderScreen(store);
		expect(screen.getByText(/Esta aula ainda não tem PDF/)).toBeTruthy();
		expect(screen.getByText("Nada publicado ainda")).toBeTruthy();
		await press("quiz-da-aula");
		expect(mockPush).not.toHaveBeenCalled();
	});

	it("diz de onde vêm as perguntas, abre o quiz e os materiais", async () => {
		await renderScreen();
		expect(
			screen.getByText("As perguntas vêm de Slides - Aula 04.pdf."),
		).toBeTruthy();
		await press("quiz-da-aula");
		expect(mockPush).toHaveBeenLastCalledWith(
			"/quiz?classSessionId=aula-eng-soft-04",
		);
		await press("abrir-materiais");
		expect(mockPush).toHaveBeenLastCalledWith(
			"/aula-materiais?id=aula-eng-soft-04",
		);
	});

	it("cria a nota já ligada à aula, sem repetir o nome, e abre", async () => {
		jest.spyOn(trpc.folders.tree, "query").mockResolvedValueOnce({
			folders: [],
			notes: [{ title: "Nota de Engenharia de Software" } as NoteSummary],
		});
		const create = jest
			.spyOn(trpc.notes.create, "mutate")
			.mockResolvedValueOnce({ id: "n9", affectedNoteIds: [] } as never);
		await renderScreen();
		await press("nota-da-aula");
		expect(create).toHaveBeenCalledWith({
			title: "Nota de Engenharia de Software 2",
			content: "",
			classSessionId: "aula-eng-soft-04",
		});
		expect(mockPush).toHaveBeenLastCalledWith("/nota-detalhes?id=n9");
	});

	it("mostra só as entregas desta aula que ainda faltam", async () => {
		const store = createSyncedStore();
		const deadline = (id: string, over: Partial<Deadline> = {}) => ({
			id,
			classSessionId: SAMPLE_DETAILS.id,
			title: `Lista ${id}`,
			url: "https://classroom.google.com/c/1",
			dueAt: new Date(Date.now() + 86_400_000).toISOString(),
			submitted: false,
			...over,
		});
		store.set(deadlinesAtom, [
			deadline("1"),
			deadline("2", { submitted: true }),
			deadline("3", { classSessionId: "outra" }),
		]);
		await renderScreen(store);
		expect(screen.getByText("Lista 1")).toBeTruthy();
		expect(screen.queryByText("Lista 2")).toBeNull();
		expect(screen.queryByText("Lista 3")).toBeNull();
	});
});
