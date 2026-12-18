import * as SecureStore from "expo-secure-store";
import { createStore } from "jotai";
import { Uniwind } from "uniwind";
import { applySavedTheme, themePreferenceAtom } from "@/state/theme";

jest.mock("expo-secure-store", () => ({
	getItem: jest.fn(() => null),
	setItemAsync: jest.fn().mockResolvedValue(undefined),
}));

const getItem = SecureStore.getItem as jest.Mock;

describe("tema do app", () => {
	let setTheme: jest.SpyInstance;

	beforeEach(() => {
		setTheme = jest.spyOn(Uniwind, "setTheme").mockImplementation(() => {});
	});

	afterEach(() => setTheme.mockRestore());

	it("segue o celular enquanto o aluno não escolhe", () => {
		expect(createStore().get(themePreferenceAtom)).toBe("system");
		applySavedTheme();
		expect(setTheme).toHaveBeenCalledWith("system");
	});

	it("aplica e guarda a escolha do aluno", () => {
		const store = createStore();
		store.set(themePreferenceAtom, "dark");
		expect(store.get(themePreferenceAtom)).toBe("dark");
		expect(setTheme).toHaveBeenCalledWith("dark");
		expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
			"theme_preference",
			"dark",
		);
	});

	it("recupera a escolha ao abrir e ignora valor inválido", () => {
		getItem.mockReturnValueOnce("light");
		applySavedTheme();
		expect(setTheme).toHaveBeenLastCalledWith("light");

		getItem.mockReturnValueOnce("roxo");
		applySavedTheme();
		expect(setTheme).toHaveBeenLastCalledWith("system");
	});

	it("não quebra quando o cofre do aparelho falha", () => {
		getItem.mockImplementationOnce(() => {
			throw new Error("indisponível");
		});
		applySavedTheme();
		expect(setTheme).toHaveBeenCalledWith("system");
	});
});
