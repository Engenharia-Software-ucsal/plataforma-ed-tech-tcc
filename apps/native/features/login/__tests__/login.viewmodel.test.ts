import { act, renderHook } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Provider } from "jotai";
import { useLoginViewModel } from "@/features/login/login.viewmodel";
import { trpc } from "@/utils/trpc";

jest.mock("expo-router", () => ({
	router: {
		replace: jest.fn(),
	},
}));

jest.mock("expo-secure-store", () => ({
	getItem: jest.fn().mockReturnValue(null),
	getItemAsync: jest.fn().mockResolvedValue(null),
	setItemAsync: jest.fn().mockResolvedValue(undefined),
}));

describe("useLoginViewModel", () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it("starts idle", async () => {
		const { result } = await renderHook(() => useLoginViewModel(), {
			wrapper: Provider,
		});
		expect(result.current.status).toBe("idle");
	});

	it("moves to authenticating then back to idle on success", async () => {
		const { result } = await renderHook(() => useLoginViewModel(), {
			wrapper: Provider,
		});

		await act(async () => {
			await result.current.signInWithGoogle();
		});

		expect(router.replace).toHaveBeenCalledWith("/(tabs)/hoje");
		expect(result.current.status).toBe("idle");
	});

	describe("quando o servidor perdeu o acesso ao Classroom", () => {
		const {
			GoogleSignin,
		} = require("@react-native-google-signin/google-signin");
		const session = (id: string, classroomLinked: boolean) => ({
			sessionId: id,
			classroomLinked,
			user: {
				id: "u1",
				name: "Maria",
				email: "maria@ucsal.edu.br",
				avatarUrl: null,
			},
		});
		const signIn = async () => {
			const { result } = await renderHook(() => useLoginViewModel(), {
				wrapper: Provider,
			});
			await act(async () => {
				await result.current.signInWithGoogle();
			});
			return result;
		};
		const savedSessions = () =>
			(SecureStore.setItemAsync as jest.Mock).mock.calls
				.filter(([key]) => key === "session_id")
				.map(([, id]) => id);

		it("pede o consentimento de novo e usa a sessão nova", async () => {
			jest
				.spyOn(trpc.auth.loginWithGoogle, "mutate")
				.mockResolvedValueOnce(session("antiga", false))
				.mockResolvedValueOnce(session("nova", true));
			const logout = jest.spyOn(trpc.auth.logout, "mutate");
			await signIn();

			expect(GoogleSignin.signIn).toHaveBeenCalledTimes(2);
			const configs = (GoogleSignin.configure as jest.Mock).mock.calls.map(
				([config]) => Boolean(config.forceCodeForRefreshToken),
			);
			expect(configs).toEqual([true, false]);
			expect(logout).toHaveBeenCalledTimes(1);
			expect(savedSessions()).toEqual(["antiga", "nova"]);
		});

		it("se o aluno desistir do consentimento, entra do mesmo jeito", async () => {
			jest
				.spyOn(trpc.auth.loginWithGoogle, "mutate")
				.mockResolvedValueOnce(session("antiga", false));
			(GoogleSignin.signIn as jest.Mock)
				.mockResolvedValueOnce({ data: { serverAuthCode: "code" } })
				.mockRejectedValueOnce(new Error("cancelado"));
			const result = await signIn();

			expect(savedSessions()).toEqual(["antiga"]);
			expect(result.current.status).toBe("idle");
			expect(router.replace).toHaveBeenCalledWith("/(tabs)/hoje");
		});
	});

	it("entra sem esperar o Classroom terminar", async () => {
		jest
			.spyOn(trpc.class.syncFromClassroom, "mutate")
			.mockReturnValueOnce(new Promise(() => {}));
		const { result } = await renderHook(() => useLoginViewModel(), {
			wrapper: Provider,
		});
		await act(async () => {
			await result.current.signInWithGoogle();
		});
		expect(router.replace).toHaveBeenCalledWith("/(tabs)/hoje");
	});

	it("não entra quando o servidor recusa o login", async () => {
		jest
			.spyOn(trpc.auth.loginWithGoogle, "mutate")
			.mockRejectedValueOnce(new Error("Use seu e-mail @ucsal.edu.br"));
		const { result } = await renderHook(() => useLoginViewModel(), {
			wrapper: Provider,
		});

		await act(async () => {
			await result.current.signInWithGoogle();
		});

		expect(router.replace).not.toHaveBeenCalled();
		expect(result.current.status).toBe("error");
		expect(result.current.error).toBe("Use seu e-mail @ucsal.edu.br");
	});

	it("surfaces an error message when authentication fails", async () => {
		const {
			GoogleSignin,
		} = require("@react-native-google-signin/google-signin");
		(GoogleSignin.signIn as jest.Mock).mockRejectedValueOnce(
			new Error("network error"),
		);

		const { result } = await renderHook(() => useLoginViewModel(), {
			wrapper: Provider,
		});

		await act(async () => {
			await result.current.signInWithGoogle();
		});

		expect(result.current.status).toBe("error");
		expect(result.current.error).toBe("network error");
	});
});
