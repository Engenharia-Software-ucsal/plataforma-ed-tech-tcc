import * as SecureStore from "expo-secure-store";
import { atom } from "jotai";

/**
 * Preferências guardadas no cofre do aparelho. Escrever um pedaço atualiza só ele;
 * escrever `null` volta ao padrão e apaga o que estava salvo (usado ao sair da conta).
 */
export function storedAtom<T extends object>(key: string, defaults: T) {
	function read(): T {
		try {
			const saved = SecureStore.getItem(key);
			return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
		} catch {
			// Sem armazenamento ou com valor corrompido, vale o padrão.
			return defaults;
		}
	}

	/** Se o cofre falhar, a escolha vale até o app fechar. */
	async function write(value: T | null) {
		try {
			if (value === null) await SecureStore.deleteItemAsync(key);
			else await SecureStore.setItemAsync(key, JSON.stringify(value));
		} catch {}
	}

	const baseAtom = atom<T>(read());
	return atom(
		(get) => get(baseAtom),
		(get, set, patch: Partial<T> | null) => {
			if (patch === null) {
				set(baseAtom, defaults);
				void write(null);
				return;
			}
			const next = { ...get(baseAtom), ...patch };
			set(baseAtom, next);
			void write(next);
		},
	);
}
