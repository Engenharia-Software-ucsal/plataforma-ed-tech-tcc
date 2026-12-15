import { render, screen } from "@testing-library/react-native";
import { ClassCard } from "@/components/organisms/ClassCard";
import type { ClassSession } from "@/features/aulas/aulas.model";

const session: ClassSession = {
	id: "class-eng-sw",
	startTime: "19:00",
	endTime: "20:40",
	weekdays: [1, 3],
	subject: "Engenharia de Software",
	professor: "Prof. Ana Silva",
	room: "Sala 302 · BL-A",
};

describe("ClassCard", () => {
	it("mostra matéria, dias, horário, sala e entregas", async () => {
		await render(<ClassCard session={session} next="hoje" dueCount={2} />);
		expect(screen.getByText("Engenharia de Software")).toBeTruthy();
		expect(screen.getByText("Seg e Qua, 19:00 às 20:40")).toBeTruthy();
		expect(screen.getByText("Sala 302 · BL-A")).toBeTruthy();
		expect(screen.getByText(/Próxima aula: hoje/)).toBeTruthy();
		expect(screen.getByText("2 entregas nesta semana")).toBeTruthy();
	});

	it("não mostra como certo o horário e a sala que o Classroom não informou", async () => {
		await render(
			<ClassCard
				session={{
					...session,
					startTime: "08:00",
					endTime: "09:30",
					weekdays: [],
					room: "Sala a definir · Classroom",
				}}
			/>,
		);
		expect(screen.getByText("Dia e horário não informados")).toBeTruthy();
		expect(screen.queryByText(/08:00/)).toBeNull();
		expect(screen.queryByText(/a definir/)).toBeNull();
	});
});
