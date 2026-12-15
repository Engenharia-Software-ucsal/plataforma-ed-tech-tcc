import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { BackHeader } from "@/components/molecules/BackHeader";

const SECTIONS = [
	{
		title: "1. Para que serve",
		text: "O app lê suas turmas, tópicos, avisos e atividades do Google Classroom, só para organizar e apoiar seus estudos. O acesso é somente de leitura.",
	},
	{
		title: "2. Base legal",
		text: "Seu consentimento livre, informado e inequívoco, conforme o art. 7º, I da LGPD (Lei 13.709/2018).",
	},
	{
		title: "3. Inteligência artificial",
		text: "Seus dados, trabalhos e notas não são usados para treinar modelos de IA nem divulgados publicamente, respeitando também a Lei de Direitos Autorais (Lei 9.610/1998).",
	},
	{
		title: "4. Seus direitos",
		text: "Você pode retirar o consentimento e excluir a conta e todos os dados guardados quando quiser (art. 18 da LGPD).",
	},
];

/** Termo de consentimento em tela inteira, com o aceite no fim da leitura. */
export function ConsentTerms({
	visible,
	onAccept,
	onClose,
}: {
	visible: boolean;
	onAccept: () => void;
	/** Sai sem mudar o aceite. */
	onClose: () => void;
}) {
	const insets = useSafeAreaInsets();

	return (
		<Modal
			visible={visible}
			animationType="fade"
			statusBarTranslucent
			navigationBarTranslucent
			onRequestClose={onClose}
			testID="terms-modal"
		>
			<View className="flex-1 bg-surface-primary">
				<ScrollView
					contentContainerStyle={{
						flexGrow: 1,
						paddingTop: insets.top + 20,
						paddingBottom: insets.bottom + 16,
						paddingHorizontal: 20,
						gap: 20,
					}}
				>
					<BackHeader title="Termo de consentimento" onBack={onClose} />

					<View className="gap-5">
						{SECTIONS.map(({ title, text }) => (
							<View key={title} className="gap-1">
								<AppText
									variant="body"
									className="font-bold text-base"
									accessibilityRole="header"
								>
									{title}
								</AppText>
								<AppText
									variant="body"
									tone="secondary"
									className="text-[15px] leading-6"
								>
									{text}
								</AppText>
							</View>
						))}
					</View>

					<View className="mt-auto gap-3 pt-4">
						<AppButton label="Li e aceito" onPress={onAccept} />
						<AppButton
							label="Voltar sem aceitar"
							variant="secondary"
							onPress={onClose}
						/>
					</View>
				</ScrollView>
			</View>
		</Modal>
	);
}
