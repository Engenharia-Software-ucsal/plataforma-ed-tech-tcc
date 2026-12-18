import { renderHook } from "@testing-library/react-native";
import { Provider } from "jotai";
import type { ReactNode } from "react";
import { useAulasViewModel } from "@/features/aulas/aulas.viewmodel";
import { createSyncedStore } from "@/test-utils/classroom-store";

describe("useAulasViewModel", () => {
	it("exposes filtered sessions for default semester 2026.2, semesters list, and no next class without weekdays", async () => {
		const { result } = await renderHook(() => useAulasViewModel(), {
			wrapper: ({ children }: { children: ReactNode }) => (
				<Provider store={createSyncedStore()}>{children}</Provider>
			),
		});
		expect(result.current.others.length).toBe(5);
		expect(result.current.semesters).toEqual(["2026.2", "2026.1"]);
		expect(result.current.selectedSemester).toBe("2026.2");
		expect(result.current.next).toBeNull();
		expect(result.current.missingWeekdays).toBe(true);
	});
});
