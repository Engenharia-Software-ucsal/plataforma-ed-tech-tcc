import { act, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { Text } from "react-native";
import Index from "@/app/index";
import { useSavedSession } from "@/hooks/use-saved-session";
import { saveSessionUser } from "@/lib/saved-session";
import { currentUserAtom, errorAtom } from "@/state/auth";
import { learningPreferencesAtom } from "@/state/learning";
import { clearLocalSessionAtomAction } from "@/state/session";
import { trpc } from "@/utils/trpc";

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

const mockReplace = jest.fn();
jest.mock("expo-router", () => {
	const { Text: MockText } = require("react-native");
	return {
		router: {
			replace: (href: string) => mockReplace(href),
			canDismiss: () => false,
		},
		Redirect: ({ href }: { href: string }) => <MockText>{href}</MockText>,
	};
});

const ana = { name: "Ana", email: "ana@ucsal.edu.br", avatarUrl: null };

function App() {
	useSavedSession();
	return <Index />;
}

async function openApp() {
	const store = createStore();
	await render(
		<Provider store={store}>
			<App />
			<Text>pronto</Text>
		</Provider>,
	);
	return store;
}

async function signedIn() {
	mockVault.set("session_id", "s1");
	await saveSessionUser(ana);
}

/** Em teste o cliente devolve exemplos; aqui ele roda como no aparelho. */
async function callServer(response: () => Promise<unknown>) {
	const env = process.env as Record<string, string | undefined>;
	const { NODE_ENV, EXPO_PUBLIC_SERVER_URL } = env;
	const originalFetch = globalThis.fetch;
	env.NODE_ENV = "production";
	env.EXPO_PUBLIC_SERVER_URL = "https://servidor.exemplo";
	globalThis.fetch = jest.fn(response) as unknown as typeof fetch;
	try {
		await act(async () => {
			await trpc.class.saved.query().catch(() => {});
		});
	} finally {
		env.NODE_ENV = NODE_ENV;
		env.EXPO_PUBLIC_SERVER_URL = EXPO_PUBLIC_SERVER_URL;
		globalThis.fetch = originalFetch;
	}
}

const refusal = (status: number, code: string) => async () => ({
	ok: false,
	status,
	json: async () => ({ error: { message: code, data: { code } } }),
});

describe("continuar conectado", () => {
	beforeEach(() => {
		mockVault.clear();
		mockReplace.mockClear();
	});

	it("quem nunca entrou vai para o login", async () => {
		await openApp();
		expect(screen.getByText("/login")).toBeTruthy();
	});

	it("reabrir o app vai direto para Hoje, com a conta do aluno", async () => {
		await signedIn();
		const store = await openApp();
		expect(screen.getByText("/(tabs)/hoje")).toBeTruthy();
		expect(store.get(currentUserAtom)).toEqual(ana);
	});

	it("dados salvos estragados levam ao login, sem travar", async () => {
		mockVault.set("session_id", "s1");
		mockVault.set("session_user", "{quebrado");
		await openApp();
		expect(screen.getByText("/login")).toBeTruthy();
	});

	it("depois de sair da conta, reabrir pede o login", async () => {
		await signedIn();
		const store = await openApp();
		await act(async () => store.set(clearLocalSessionAtomAction));
		expect(mockVault.has("session_id")).toBe(false);
		expect(mockVault.has("session_user")).toBe(false);
	});

	it("sem internet ou com o servidor em falha, ninguém é desconectado", async () => {
		await signedIn();
		const store = await openApp();
		await callServer(() => Promise.reject(new Error("Network request failed")));
		await callServer(refusal(500, "INTERNAL_SERVER_ERROR"));
		expect(store.get(currentUserAtom)).toEqual(ana);
		expect(mockReplace).not.toHaveBeenCalled();
	});

	it("sessão vencida volta ao login com aviso e guarda as preferências", async () => {
		await signedIn();
		const store = await openApp();
		store.set(learningPreferencesAtom, { neurodivergent: "sim" });
		await callServer(refusal(401, "UNAUTHORIZED"));

		expect(mockReplace).toHaveBeenCalledWith("/login");
		expect(store.get(currentUserAtom)).toBeNull();
		expect(store.get(errorAtom)).toBe("Sua sessão terminou. Entre de novo.");
		expect(mockVault.has("session_id")).toBe(false);
		expect(store.get(learningPreferencesAtom).neurodivergent).toBe("sim");
	});

	it("recusa de uma sessão antiga não derruba o login novo", async () => {
		await signedIn();
		const store = await openApp();
		await callServer(async () => {
			mockVault.set("session_id", "s2");
			return refusal(401, "UNAUTHORIZED")();
		});
		expect(store.get(currentUserAtom)).toEqual(ana);
		expect(mockVault.get("session_id")).toBe("s2");
	});
});
