import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { createStore, Provider } from "jotai";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { shareExport } from "@/features/perfil/data-export";
import { PerfilScreen } from "@/features/perfil/PerfilScreen";
import { currentUserAtom } from "@/state/auth";
import { classSessionsAtom } from "@/state/classroom";
import { learningPreferencesAtom } from "@/state/learning";
import { SAMPLE_SESSIONS } from "@/test-utils/classroom-fixtures";
import { TrpcClientError, trpc } from "@/utils/trpc";

jest.mock("expo-secure-store", () => ({
	deleteItemAsync: jest.fn().mockResolvedValue(undefined),
	getItemAsync: jest.fn().mockResolvedValue(null),
	setItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/features/perfil/data-export", () => ({
	shareExport: jest.fn(),
	removeExportFile: jest.fn(),
}));

async function renderScreen(onSignOut?: () => void) {
	const store = createStore();
	store.set(currentUserAtom, {
		name: "Aluna Teste",
		email: "aluna.teste@ucsal.edu.br",
	});
	store.set(classSessionsAtom, SAMPLE_SESSIONS.slice(0, 2));
	await render(
		<SafeAreaProvider>
			<Provider store={store}>
				<PerfilScreen onSignOut={onSignOut} />
			</Provider>
		</SafeAreaProvider>,
	);
	return store;
}

const press = (testID: string) =>
	act(async () => {
		fireEvent.press(screen.getByTestId(testID));
	});

afterEach(() => {
	jest.restoreAllMocks();
	jest.clearAllMocks();
});

describe("PerfilScreen", () => {
	it("mostra o aluno e sincroniza com o Classroom", async () => {
		await renderScreen();
		expect(screen.getByText("Aluna Teste")).toBeTruthy();
		expect(screen.getByText("AT")).toBeTruthy();
		expect(screen.getByText("aluna.teste@ucsal.edu.br")).toBeTruthy();
		expect(screen.getByText("Conta institucional @ucsal.edu.br")).toBeTruthy();

		await press("perfil-sync-classroom-button");
		expect(screen.getByText(/Atualizado às/)).toBeTruthy();
	});
});

describe("PerfilScreen — controle de dados", () => {
	it("lista as 6 permissões, todas de leitura, e volta ao menu", async () => {
		await renderScreen();
		expect(screen.queryByText("O que o app lê")).toBeNull();
		await press("perfil-dados");
		await press("dados-leitura");
		expect(screen.getByText(/São 6 permissões/)).toBeTruthy();
		expect(screen.getByText("drive.readonly")).toBeTruthy();
		await press("dados-voltar");
		expect(screen.getByTestId("dados-baixar")).toBeTruthy();
	});

	it("em um app sem as bibliotecas novas, avisa em vez de fingir que baixou", async () => {
		jest.mocked(shareExport).mockResolvedValue("unavailable");
		await renderScreen();
		await press("perfil-dados");
		await press("dados-baixar");
		expect(shareExport).toHaveBeenCalledWith({
			conta: { nome: "Aluno de teste" },
		});
		expect(screen.getByText(/precisa da versão nova do app/)).toBeTruthy();
	});

	it("só apaga respostas depois de escolher a aula e marcar que entendeu", async () => {
		const spy = jest
			.spyOn(trpc.account.deleteQuizAnswers, "mutate")
			.mockResolvedValue({ deleted: 2 });
		await renderScreen();
		await press("perfil-dados");
		await press("dados-respostas");
		await press("respostas-apagar");
		await press(`respostas-${SAMPLE_SESSIONS[1].id}`);
		await press("respostas-apagar");
		expect(spy).not.toHaveBeenCalled();

		await press("respostas-entendi");
		await press("respostas-apagar");
		expect(spy).toHaveBeenCalledWith({
			classSessionId: SAMPLE_SESSIONS[1].id,
			confirm: true,
		});
		expect(screen.getByText(/as respostas foram apagadas/)).toBeTruthy();
	});

	it("apagar de todas as aulas não manda nenhuma aula", async () => {
		const spy = jest
			.spyOn(trpc.account.deleteQuizAnswers, "mutate")
			.mockRejectedValue(new TrpcClientError("sem rede"));
		await renderScreen();
		await press("perfil-dados");
		await press("dados-respostas");
		await press("respostas-todas");
		await press("respostas-entendi");
		await press("respostas-apagar");
		expect(spy).toHaveBeenCalledWith({
			classSessionId: undefined,
			confirm: true,
		});
		expect(screen.getByText(/Não foi possível apagar agora/)).toBeTruthy();
	});
});

describe("PerfilScreen — sair da conta", () => {
	it("pede confirmação antes de sair e não sai ao cancelar", async () => {
		const onSignOut = jest.fn();
		await renderScreen(onSignOut);

		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-sign-out-button"));
		});
		expect(screen.getByText("Sair da conta?")).toBeTruthy();
		expect(onSignOut).not.toHaveBeenCalled();

		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-cancel-sheet"));
		});
		expect(onSignOut).not.toHaveBeenCalled();
		expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
	});

	it("ao sair, apaga do aparelho o que o aluno marcou em Meu jeito", async () => {
		const store = await renderScreen();
		await act(async () =>
			store.set(learningPreferencesAtom, { neurodivergent: "sim" }),
		);
		await press("perfil-sign-out-button");
		await press("perfil-confirm-sign-out");
		expect(store.get(learningPreferencesAtom).neurodivergent).toBeNull();
		expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(
			"learning_preferences",
		);
	});

	it("ao confirmar, apaga a chave do cofre e volta ao login", async () => {
		const onSignOut = jest.fn();
		await renderScreen(onSignOut);

		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-sign-out-button"));
		});
		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-confirm-sign-out"));
		});

		await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(1));
		expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("session_id");
	});
});

describe("PerfilScreen — excluir conta", () => {
	async function openDeleteSheet(onSignOut?: () => void) {
		await renderScreen(onSignOut);
		await press("perfil-dados");
		await press("perfil-delete-account-button");
	}

	function typeConfirmation(text: string) {
		return act(async () => {
			fireEvent.changeText(screen.getByTestId("perfil-delete-input"), text);
		});
	}

	it("só libera o botão depois de digitar EXCLUIR", async () => {
		const deleteSpy = jest.spyOn(trpc.auth.deleteAccount, "mutate");
		await openDeleteSheet();

		await typeConfirmation("excluir");
		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-confirm-delete"));
		});
		expect(deleteSpy).not.toHaveBeenCalled();

		await typeConfirmation("EXCLUIR");
		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-confirm-delete"));
		});
		expect(deleteSpy).toHaveBeenCalledWith({ confirmation: "EXCLUIR" });
	});

	it("apaga no servidor, limpa o aparelho e volta ao login", async () => {
		const onSignOut = jest.fn();
		jest
			.spyOn(trpc.auth.deleteAccount, "mutate")
			.mockResolvedValue({ deleted: true });
		await openDeleteSheet(onSignOut);

		await typeConfirmation("EXCLUIR");
		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-confirm-delete"));
		});

		await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(1));
		expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("session_id");
	});

	it("se o servidor falhar, avisa e NÃO limpa o aparelho nem sai", async () => {
		const onSignOut = jest.fn();
		jest
			.spyOn(trpc.auth.deleteAccount, "mutate")
			.mockRejectedValue(new TrpcClientError("sem rede"));
		await openDeleteSheet(onSignOut);

		await typeConfirmation("EXCLUIR");
		await act(async () => {
			fireEvent.press(screen.getByTestId("perfil-confirm-delete"));
		});

		await waitFor(() =>
			expect(screen.getByTestId("perfil-delete-error")).toBeTruthy(),
		);
		expect(onSignOut).not.toHaveBeenCalled();
		expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
	});
});
