import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AvisosConfigScreen } from "@/features/avisos-config/AvisosConfigScreen";
import * as scheduler from "@/features/avisos-config/scheduler";
import { noticePreferencesAtom } from "@/state/notice-preferences";

jest.mock("@/features/avisos-config/scheduler");
const permission = jest.mocked(scheduler.requestNoticePermission);

async function renderAndTurnOn(result: scheduler.PermissionResult) {
	permission.mockResolvedValue(result);
	jest.mocked(scheduler.getNoticePermission).mockResolvedValue(result);
	const store = createStore();
	store.set(noticePreferencesAtom, null);
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<AvisosConfigScreen />
			</Provider>
		</SafeAreaProvider>,
	);
	expect(permission).not.toHaveBeenCalled();
	await act(async () => {
		fireEvent(screen.getByTestId("avisos-ligados"), "valueChange", true);
	});
	return store;
}

afterEach(() => jest.clearAllMocks());

describe("AvisosConfigScreen", () => {
	it("só pede permissão quando o aluno liga, e então mostra as opções", async () => {
		const store = await renderAndTurnOn("granted");
		expect(store.get(noticePreferencesAtom).enabled).toBe(true);
		await act(async () => {
			fireEvent.press(screen.getByTestId("avisos-pausar"));
		});
		expect(store.get(noticePreferencesAtom).pausedUntil).toBeGreaterThan(
			Date.now(),
		);
		expect(screen.getByText("Voltar a avisar agora")).toBeTruthy();
	});

	it.each([
		["denied", "Os avisos estão bloqueados"],
		["unavailable", "Precisa da versão nova do app"],
	] as const)(
		"%s: continua desligado e explica o motivo",
		async (result, text) => {
			const store = await renderAndTurnOn(result);
			expect(store.get(noticePreferencesAtom).enabled).toBe(false);
			expect(screen.getByText(text)).toBeTruthy();
		},
	);
});
