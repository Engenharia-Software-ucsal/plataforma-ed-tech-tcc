import { render, screen } from "@testing-library/react-native";
import { AppText } from "@/components/atoms/AppText";

describe("AppText", () => {
	it("renders children", async () => {
		await render(<AppText>Próxima aula</AppText>);
		expect(screen.getByText("Próxima aula")).toBeTruthy();
	});

	it("applies the heading font by default", async () => {
		await render(<AppText testID="txt">Título</AppText>);
		const node = screen.getByTestId("txt");
		expect(node.props.className).toContain("font-heading");
	});

	it("applies the mono font and accent tone when requested", async () => {
		await render(
			<AppText testID="txt" variant="mono" tone="accent">
				08:00
			</AppText>,
		);
		const node = screen.getByTestId("txt");
		expect(node.props.className).toContain("font-mono");
		expect(node.props.className).toContain("text-accent-primary");
	});

	it("negrito usa a família em negrito, e não o peso da fonte do sistema", async () => {
		await render(
			<>
				<AppText testID="titulo" className="font-bold text-lg">
					Título
				</AppText>
				<AppText
					testID="corpo"
					variant="body"
					className="font-semibold text-sm"
				>
					Corpo
				</AppText>
			</>,
		);
		const classes = (id: string) =>
			screen.getByTestId(id).props.className.split(" ");
		expect(classes("titulo")).toContain("font-heading-bold");
		expect(classes("titulo")).toContain("text-lg");
		expect(classes("titulo")).not.toContain("font-bold");
		expect(classes("corpo")).toContain("font-body-bold");
		expect(classes("corpo")).not.toContain("font-semibold");
	});
});
