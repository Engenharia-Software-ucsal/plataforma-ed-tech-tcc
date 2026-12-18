import * as SecureStore from "expo-secure-store";
import { atom } from "jotai";
import { Uniwind } from "uniwind";

export type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "theme_preference";

function readSavedPreference(): ThemePreference {
	try {
		const saved = SecureStore.getItem(THEME_STORAGE_KEY);
		return saved === "light" || saved === "dark" ? saved : "system";
	} catch {
		// Sem armazenamento (web ou cofre indisponível) o app segue o celular.
		return "system";
	}
}

const preferenceAtom = atom<ThemePreference>(readSavedPreference());

/** Aplica o tema salvo. Chamado uma vez, antes da primeira tela. */
export function applySavedTheme() {
	Uniwind.setTheme(readSavedPreference());
}

/** É do aparelho, não da conta: continua valendo depois de sair. */
export const themePreferenceAtom = atom(
	(get) => get(preferenceAtom),
	(_get, set, preference: ThemePreference) => {
		set(preferenceAtom, preference);
		Uniwind.setTheme(preference);
		SecureStore.setItemAsync(THEME_STORAGE_KEY, preference).catch(() => {});
	},
);
