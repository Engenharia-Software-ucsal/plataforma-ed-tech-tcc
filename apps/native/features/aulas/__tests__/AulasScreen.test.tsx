import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AulasScreen } from "@/features/aulas/AulasScreen";
import { createSyncedStore } from "@/test-utils/classroom-store";
import { trpc } from "@/utils/trpc";

describe("AulasScreen", () => {
	it("renders the hero, semester chips, full class list, and syncs Classroom on button press", async () => {
		await render(
			<SafeAreaProvider>
				<Provider store={createSyncedStore()}>
					<AulasScreen />
				</Provider>
			</SafeAreaProvider>,
		);
		expect(screen.getByText("Engenharia de Software")).toBeTruthy();
		expect(screen.getByText("Banco de Dados II")).toBeTruthy();

		expect(screen.getByTestId("semester-chip-2026.2")).toBeTruthy();
		expect(screen.getByTestId("semester-chip-2026.1")).toBeTruthy();
		expect(screen.getByTestId("semester-chip-todos")).toBeTruthy();
		expect(screen.getByText("Todos")).toBeTruthy();

		await act(async () => {
			fireEvent.press(screen.getByTestId("semester-chip-2026.1"));
		});

		expect(screen.getAllByText("Estrutura de Dados").length).toBeGreaterThan(0);
		expect(screen.getByText("Arquitetura de Computadores")).toBeTruthy();

		const syncButton = screen.getByTestId("sync-classroom-button");
		expect(syncButton).toBeTruthy();

		await act(async () => {
			fireEvent.press(syncButton);
		});

		expect(screen.getByText(/^Atualizado às/)).toBeTruthy();
	});

	it("sem aulas, explica o estado e avisa quando a sincronização falha", async () => {
		await render(
			<SafeAreaProvider>
				<Provider>
					<AulasScreen />
				</Provider>
			</SafeAreaProvider>,
		);
		expect(screen.getByText(/Toque em Atualizar/)).toBeTruthy();
		expect(screen.queryByTestId("next-class")).toBeNull();

		jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockRejectedValueOnce(new Error("offline"));
		await act(async () => {
			fireEvent.press(screen.getByTestId("sync-classroom-button"));
		});
		expect(screen.getByText(/Não foi possível atualizar/)).toBeTruthy();
	});
});
