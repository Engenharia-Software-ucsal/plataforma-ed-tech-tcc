import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { createStore, Provider } from "jotai";
import { ScreenHeader } from "@/components/molecules/ScreenHeader";
import { currentUserAtom } from "@/state/auth";
import { classroomNotificationsAtom } from "@/state/classroom";
import { markNoticesSeenAtomAction } from "@/state/notices";
import { clearLocalSessionAtomAction } from "@/state/session";
import { SAMPLE_NOTIFICATIONS } from "@/test-utils/classroom-fixtures";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("expo-secure-store", () => ({
	getItem: jest.fn().mockReturnValue(null),
	setItemAsync: jest.fn().mockResolvedValue(undefined),
	deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

const notice = (id: string, createdAt: string) => ({
	...SAMPLE_NOTIFICATIONS[0],
	id,
	createdAt,
	read: false,
});

describe("ScreenHeader", () => {
	it("leva aos avisos e ao perfil, com as iniciais do aluno", async () => {
		const store = createStore();
		store.set(currentUserAtom, {
			name: "Maria Souza Lima",
			email: "maria@ucsal.edu.br",
		});
		await render(
			<Provider store={store}>
				<ScreenHeader title="Hoje" />
			</Provider>,
		);
		expect(screen.getByText("MS")).toBeTruthy();
		expect(screen.queryByTestId("header-avisos-count")).toBeNull();

		await act(async () => {
			fireEvent.press(screen.getByTestId("header-avisos"));
			fireEvent.press(screen.getByTestId("header-perfil"));
		});
		expect(mockPush.mock.calls).toEqual([["/notificacoes"], ["/perfil"]]);
	});

	it("conta só os avisos novos e esquece o que foi visto ao sair da conta", async () => {
		const store = createStore();
		const first = notice("a", "2026-12-14T10:00:00.000Z");
		const second = notice("b", "2026-12-15T10:00:00.000Z");
		store.set(classroomNotificationsAtom, [first]);
		await render(
			<Provider store={store}>
				<ScreenHeader title="Hoje" />
			</Provider>,
		);
		expect(screen.getByLabelText("Avisos, 1 novo")).toBeTruthy();

		await act(async () => store.set(markNoticesSeenAtomAction));
		expect(screen.queryByTestId("header-avisos-count")).toBeNull();

		await act(async () =>
			store.set(classroomNotificationsAtom, [second, first]),
		);
		expect(screen.getByLabelText("Avisos, 1 novo")).toBeTruthy();

		await act(async () => store.set(clearLocalSessionAtomAction));
		expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("notices_seen_at");
	});
});
