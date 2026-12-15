import { trpc } from "@/utils/trpc";

jest.mock("expo-secure-store", () => ({
	getItemAsync: jest.fn().mockResolvedValue(null),
}));

const input = { serverAuthCode: "code" };

/** Em teste o cliente devolve exemplos; aqui ele roda como no aparelho. */
describe("loginWithGoogle fora do modo de teste", () => {
	const env = process.env as Record<string, string | undefined>;
	const { NODE_ENV, EXPO_PUBLIC_SERVER_URL } = env;
	const originalFetch = globalThis.fetch;

	beforeEach(() => {
		env.NODE_ENV = "production";
		env.EXPO_PUBLIC_SERVER_URL = "https://servidor.exemplo";
	});

	afterEach(() => {
		env.NODE_ENV = NODE_ENV;
		env.EXPO_PUBLIC_SERVER_URL = EXPO_PUBLIC_SERVER_URL;
		globalThis.fetch = originalFetch;
	});

	it("lança a mensagem do servidor quando o login é recusado", async () => {
		globalThis.fetch = jest.fn().mockResolvedValue({
			ok: false,
			status: 403,
			json: async () => ({
				error: {
					message: "Use seu e-mail @ucsal.edu.br",
					data: { code: "FORBIDDEN" },
				},
			}),
		});
		await expect(trpc.auth.loginWithGoogle.mutate(input)).rejects.toThrow(
			"Use seu e-mail @ucsal.edu.br",
		);
	});

	it("lança erro sem conexão ou com resposta inválida, nunca um usuário de exemplo", async () => {
		globalThis.fetch = jest
			.fn()
			.mockRejectedValue(new Error("Network request failed"));
		await expect(trpc.auth.loginWithGoogle.mutate(input)).rejects.toThrow(
			"Network request failed",
		);
		globalThis.fetch = jest
			.fn()
			.mockResolvedValue({ ok: true, json: async () => null });
		await expect(trpc.auth.loginWithGoogle.mutate(input)).rejects.toThrow(
			"Resposta inválida do servidor.",
		);
	});
});
