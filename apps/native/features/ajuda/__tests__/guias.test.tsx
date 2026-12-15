import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AjudaScreen } from "@/features/ajuda/AjudaScreen";
import { GuideButton } from "@/features/ajuda/GuideButton";
import type { GuideId } from "@/features/ajuda/guides";
import { clearDevicePreferencesAtomAction } from "@/state/device-preferences";
import { guidesAtom } from "@/state/guides";

const press = (id: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(id));
	});

async function open(guide: GuideId, store = createStore()) {
	const view = await render(
		<Provider store={store}>
			<GuideButton guide={guide} />
		</Provider>,
	);
	return { store, view };
}

describe("dicas de cada tela", () => {
	it("abrem sozinhas no primeiro acesso e não voltam depois de fechadas", async () => {
		const { store, view } = await open("notas");
		expect(screen.getByText("Como usar: Notas")).toBeTruthy();

		await press("dicas-entendi");
		expect(screen.queryByTestId("dicas-notas")).toBeNull();
		expect(store.get(guidesAtom).seen).toEqual(["notas"]);

		await view.unmount();
		await open("notas", store);
		expect(screen.queryByTestId("dicas-notas")).toBeNull();
	});

	it("ver uma tela não marca as outras", async () => {
		const { store, view } = await open("hoje");
		await press("dicas-entendi");
		await view.unmount();
		await open("quiz", store);
		expect(screen.getByText("Como usar: Quiz")).toBeTruthy();
	});

	it("o ? abre de novo, sem oferecer silenciar", async () => {
		const { store } = await open("hoje");
		await press("dicas-silenciar");
		expect(store.get(guidesAtom).muted).toBe(true);
		expect(screen.queryByTestId("dicas-hoje")).toBeNull();

		await press("abrir-dicas");
		expect(screen.getByTestId("dicas-hoje")).toBeTruthy();
		expect(screen.queryByTestId("dicas-silenciar")).toBeNull();
	});

	it("telas de consulta só abrem as dicas a pedido", async () => {
		await open("perfil");
		expect(screen.queryByTestId("dicas-perfil")).toBeNull();
		await press("abrir-dicas");
		expect(screen.getByTestId("dicas-perfil")).toBeTruthy();
	});

	it("outra pessoa no mesmo aparelho começa com as dicas", async () => {
		const { store } = await open("hoje");
		await press("dicas-entendi");
		await act(async () => {
			await store.set(clearDevicePreferencesAtomAction);
		});
		expect(store.get(guidesAtom)).toEqual({ seen: [], muted: false });
	});

	it("“Como usar o app” lista as telas e liga de novo as dicas automáticas", async () => {
		const store = createStore();
		store.set(guidesAtom, { muted: true });
		await render(
			<SafeAreaProvider>
				<Provider store={store}>
					<AjudaScreen />
				</Provider>
			</SafeAreaProvider>,
		);
		await press("guia-nota");
		expect(screen.getByText("Ligue uma nota a outra")).toBeTruthy();
		await press("dicas-entendi");

		await act(async () => {
			fireEvent(screen.getByTestId("dicas-automaticas"), "valueChange", true);
		});
		expect(store.get(guidesAtom).muted).toBe(false);
	});
});
