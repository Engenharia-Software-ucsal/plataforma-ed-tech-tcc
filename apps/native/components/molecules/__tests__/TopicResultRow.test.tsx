import { render, screen } from "@testing-library/react-native";
import { TopicResultRow } from "@/components/molecules/TopicResultRow";

describe("TopicResultRow", () => {
	it("mostra o assunto e, em palavras, como foi", async () => {
		await render(<TopicResultRow label="Princípios SOLID" outcome="chute" />);
		expect(screen.getByText("Princípios SOLID")).toBeTruthy();
		expect(screen.getByText("Acertou no chute")).toBeTruthy();
	});

	it("diz onde rever só o que precisa ser revisto", async () => {
		const view = await render(
			<TopicResultRow label="SOLID" outcome="rever" source="Slides.pdf" />,
		);
		expect(screen.getByText("Está em Slides.pdf")).toBeTruthy();
		await view.unmount();
		await render(
			<TopicResultRow label="SOLID" outcome="sabia" source="Slides.pdf" />,
		);
		expect(screen.queryByText("Está em Slides.pdf")).toBeNull();
	});
});
