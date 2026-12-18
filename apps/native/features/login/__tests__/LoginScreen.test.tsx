import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Provider } from "jotai";
import { LoginScreen } from "@/features/login/LoginScreen";

jest.mock("expo-router", () => ({
	router: {
		replace: jest.fn(),
	},
}));

async function renderLogin() {
	await render(
		<Provider>
			<LoginScreen />
		</Provider>,
	);
}

async function press(text: string) {
	await act(async () => {
		fireEvent.press(screen.getByText(text));
	});
}

const isAccepted = () =>
	screen.getByTestId("terms-checkbox").props.accessibilityState.checked;

describe("LoginScreen", () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it("diz o que o app lê e só libera o botão depois do aceite", async () => {
		await renderLogin();

		expect(screen.getByText("Plataforma EdTech")).toBeTruthy();
		expect(screen.getByText("Você pensa, a IA apoia")).toBeTruthy();
		expect(screen.getByText(/cognitive offloading/)).toBeTruthy();
		expect(screen.getByText("Apoio para pessoas com deficiência")).toBeTruthy();
		expect(screen.getByText("Só lê o seu Classroom")).toBeTruthy();
		expect(screen.getByText("Para entrar, aceite o termo acima.")).toBeTruthy();

		await press("Entrar com Google");
		expect(GoogleSignin.signIn).not.toHaveBeenCalled();
	});

	it("entra com o termo aceito e volta a bloquear se desmarcar", async () => {
		await renderLogin();

		await press("Li e aceito o termo de consentimento");
		expect(screen.getByText("Use seu e-mail @ucsal.edu.br")).toBeTruthy();
		await press("Entrar com Google");
		expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
		// Enquanto o login corre, o botão diz "Entrando…".
		await screen.findByText("Entrar com Google");

		await press("Li e aceito o termo de consentimento");
		await press("Entrar com Google");
		expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
	});

	it("mostra o termo inteiro e marca o aceite no fim da leitura", async () => {
		await renderLogin();
		await press("Ler o termo");

		expect(screen.getByText("1. Para que serve")).toBeTruthy();
		expect(screen.getByText("2. Base legal")).toBeTruthy();
		expect(screen.getByText("3. Inteligência artificial")).toBeTruthy();
		expect(screen.getByText("4. Seus direitos")).toBeTruthy();

		await press("Li e aceito");
		expect(screen.queryByText("1. Para que serve")).toBeNull();
		expect(isAccepted()).toBe(true);
	});

	it("voltar sem aceitar não marca o termo", async () => {
		await renderLogin();
		await press("Ler o termo");
		await press("Voltar sem aceitar");

		expect(screen.queryByText("1. Para que serve")).toBeNull();
		expect(isAccepted()).toBe(false);
	});

	it("o botão voltar do Android fecha o termo", async () => {
		await renderLogin();
		await press("Ler o termo");
		await act(async () => {
			screen.getByTestId("terms-modal").props.onRequestClose();
		});

		expect(screen.queryByText("1. Para que serve")).toBeNull();
		expect(isAccepted()).toBe(false);
	});

	it("mostra o erro quando o login falha", async () => {
		(GoogleSignin.signIn as jest.Mock).mockRejectedValueOnce(
			new Error("network error"),
		);
		await renderLogin();

		await press("Li e aceito o termo de consentimento");
		await press("Entrar com Google");

		expect(await screen.findByText(/network error/)).toBeTruthy();
	});
});
