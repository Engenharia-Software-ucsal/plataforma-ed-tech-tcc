import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createStore, Provider } from "jotai";
import { Linking } from "react-native";
import { DeadlinesCard } from "@/features/hoje/DeadlinesCard";
import {
	type Deadline,
	dueLabel,
	nextDeadlines,
} from "@/features/hoje/deadlines";
import { deadlinesAtom } from "@/state/classroom";

const NOW = new Date(2026, 11, 15, 10, 0);
const item = (
	id: string,
	due: Date,
	submitted: boolean | null = null,
): Deadline => ({
	id,
	classSessionId: "a",
	title: `Atividade ${id}`,
	url: "https://classroom.google.com/c/1",
	dueAt: due.toISOString(),
	submitted,
});

it("diz o dia do prazo em palavras", () => {
	expect(dueLabel(new Date(2026, 11, 15, 18, 0), NOW)).toBe("hoje, 18:00");
	expect(dueLabel(new Date(2026, 11, 16, 0, 5), NOW)).toBe("amanhã, 00:05");
	expect(dueLabel(new Date(2026, 11, 18, 23, 59), NOW)).toBe(
		"Sex, 18/12, 23:59",
	);
});

it("mostra só o que falta entregar na semana, no máximo três", () => {
	const day = (n: number) => new Date(2026, 11, n, 12, 0);
	const ids = nextDeadlines(
		[
			item("passou", day(14)),
			item("entregue", day(16), true),
			item("1", day(16), false),
			item("2", day(17)),
			item("3", day(18)),
			item("4", day(19)),
			item("longe", day(30)),
		],
		NOW,
	).map(({ id }) => id);
	expect(ids).toEqual(["1", "2", "3"]);
});

it("o cartão abre a atividade no Classroom, mas recusa link que não é de site", async () => {
	const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
	const soon = new Date(Date.now() + 3_600_000);
	const store = createStore();
	store.set(deadlinesAtom, [
		item("ok", soon),
		{ ...item("ruim", soon), url: "intent://algo#Intent;end" },
	]);
	await render(
		<Provider store={store}>
			<DeadlinesCard />
		</Provider>,
	);
	for (const id of ["entrega-ruim", "entrega-ok"]) {
		await act(async () => {
			fireEvent.press(screen.getByTestId(id));
		});
	}
	expect(open.mock.calls).toEqual([["https://classroom.google.com/c/1"]]);
});
