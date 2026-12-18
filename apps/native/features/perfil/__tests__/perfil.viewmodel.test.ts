import { act, renderHook } from "@testing-library/react-native";
import { Provider } from "jotai";
import { isInstitutionalEmail } from "@/features/perfil/perfil.model";
import { usePerfilViewModel } from "@/features/perfil/perfil.viewmodel";

jest.mock("expo-secure-store", () => ({
	deleteItemAsync: jest.fn().mockResolvedValue(undefined),
	getItemAsync: jest.fn().mockResolvedValue(null),
	setItemAsync: jest.fn().mockResolvedValue(undefined),
}));

describe("usePerfilViewModel", () => {
	it("sem aluno logado não inventa um perfil", async () => {
		const { result } = await renderHook(() => usePerfilViewModel(), {
			wrapper: Provider,
		});
		expect(result.current.profile).toBeNull();
		expect(result.current.isInstitutional).toBe(false);
	});

	it("triggers Classroom sync via syncClassroom", async () => {
		const { result } = await renderHook(() => usePerfilViewModel(), {
			wrapper: Provider,
		});
		await act(async () => {
			await result.current.syncClassroom();
		});
		expect(result.current.syncStatus).toBe("synced");
		expect(result.current.lastSyncedAt).toMatch(/^Atualizado às \d{2}:\d{2}$/);
	});

	it("calls the injected sign-out callback after cleaning the device", async () => {
		const onSignOut = jest.fn();
		const { result } = await renderHook(
			() => usePerfilViewModel({ onSignOut }),
			{
				wrapper: Provider,
			},
		);
		await act(async () => result.current.signOut());
		expect(onSignOut).toHaveBeenCalledTimes(1);
	});

	it("ao sair, zera o horário da última sincronização", async () => {
		const { result } = await renderHook(() => usePerfilViewModel(), {
			wrapper: Provider,
		});
		await act(async () => {
			await result.current.syncClassroom();
		});
		expect(result.current.lastSyncedAt).not.toBeNull();
		await act(async () => result.current.signOut());
		expect(result.current.lastSyncedAt).toBeNull();
	});
});

describe("isInstitutionalEmail", () => {
	it("aceita só o domínio @ucsal.edu.br", () => {
		expect(isInstitutionalEmail("ana@ucsal.edu.br")).toBe(true);
		expect(isInstitutionalEmail("  Ana@UCSAL.EDU.BR ")).toBe(true);
		expect(isInstitutionalEmail("ana@ucsal.br")).toBe(false);
		expect(isInstitutionalEmail("ana@gmail.com")).toBe(false);
		expect(isInstitutionalEmail("ana@outra.ucsal.edu.br.fake.com")).toBe(false);
	});
});
