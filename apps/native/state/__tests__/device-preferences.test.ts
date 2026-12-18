import * as SecureStore from "expo-secure-store";
import { createStore } from "jotai";
import { claimDevicePreferencesAtomAction } from "@/state/device-preferences";
import { learningPreferencesAtom } from "@/state/learning";

const mockVault = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
	getItem: (key: string) => mockVault.get(key) ?? null,
	getItemAsync: async (key: string) => mockVault.get(key) ?? null,
	setItemAsync: async (key: string, value: string) => {
		mockVault.set(key, value);
	},
	deleteItemAsync: async (key: string) => {
		mockVault.delete(key);
	},
}));

it("quem entra de novo mantém as preferências; outra pessoa não as herda", async () => {
	const store = createStore();
	await store.set(claimDevicePreferencesAtomAction, "ana@exemplo.com");
	store.set(learningPreferencesAtom, { neurodivergent: "sim" });
	expect(SecureStore.getItem("learning_preferences")).toContain("sim");

	await store.set(claimDevicePreferencesAtomAction, "ana@exemplo.com");
	expect(store.get(learningPreferencesAtom).neurodivergent).toBe("sim");

	await store.set(claimDevicePreferencesAtomAction, "bia@exemplo.com");
	expect(store.get(learningPreferencesAtom).neurodivergent).toBeNull();
	expect(SecureStore.getItem("learning_preferences")).toBeNull();
});
