import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Container } from "@/components/container";
import { BottomSheet } from "@/components/molecules/BottomSheet";

/** Celular com 24 de barra no topo e 48 de botões embaixo, como o Galaxy A14. */
const show = (ui: ReactElement) =>
	render(
		<SafeAreaProvider
			initialMetrics={{
				frame: { x: 0, y: 0, width: 384, height: 800 },
				insets: { top: 24, bottom: 48, left: 0, right: 0 },
			}}
		>
			{ui}
		</SafeAreaProvider>,
	);
const inScroll = (text: string) => {
	let node = screen.getByText(text).parent;
	while (node) {
		if (String(node.type).includes("ScrollView")) return true;
		node = node.parent;
	}
	return false;
};
const contentStyle = () => {
	let node = screen.getByText("conteúdo").parent;
	while (node && !node.props.contentContainerStyle) node = node.parent;
	return StyleSheet.flatten(node?.props.contentContainerStyle);
};

describe("Container", () => {
	it("nas abas não sobra faixa acima da barra; fora delas respeita os botões do celular", async () => {
		const view = await show(
			<Container insideTabs>
				<Text>conteúdo</Text>
			</Container>,
		);
		expect(contentStyle()).toMatchObject({ paddingTop: 24, paddingBottom: 0 });
		await view.unmount();

		await show(
			<Container>
				<Text>conteúdo</Text>
			</Container>,
		);
		expect(contentStyle()).toMatchObject({ paddingBottom: 48 });
	});

	it("o rodapé fica fora da rolagem, sempre à vista", async () => {
		await show(
			<Container footer={<Text>Conferir</Text>}>
				<Text>conteúdo</Text>
			</Container>,
		);
		expect(inScroll("conteúdo")).toBe(true);
		expect(inScroll("Conferir")).toBe(false);
	});
});

describe("BottomSheet", () => {
	it("título e ações ficam presos e só o meio rola; o botão Voltar do celular fecha", async () => {
		const close = jest.fn();
		await show(
			<BottomSheet
				visible
				onClose={close}
				header={<Text>Controle de dados</Text>}
				footer={<Text>Excluir</Text>}
			>
				<Text>conteúdo</Text>
			</BottomSheet>,
		);
		expect(inScroll("conteúdo")).toBe(true);
		expect(inScroll("Controle de dados")).toBe(false);
		expect(inScroll("Excluir")).toBe(false);

		let modal = screen.getByText("conteúdo").parent;
		while (modal && !modal.props.onRequestClose) modal = modal.parent;
		if (!modal) throw new Error("modal não encontrado");
		fireEvent(modal, "requestClose");
		expect(close).toHaveBeenCalledTimes(1);
	});
});
