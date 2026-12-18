import type { ReactNode } from "react";
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Modal,
	Pressable,
	ScrollView,
	useWindowDimensions,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppText } from "@/components/atoms/AppText";

export function BottomSheet({
	visible,
	onClose,
	header,
	footer,
	contentKey,
	children,
}: {
	visible: boolean;
	onClose: () => void;
	/** Título e botão de fechar, sempre à vista. */
	header?: ReactNode;
	/** Ações presas embaixo, sempre à vista. */
	footer?: ReactNode;
	/** Mude ao trocar o conteúdo, para a rolagem voltar ao começo. */
	contentKey?: string;
	children: ReactNode;
}) {
	const insets = useSafeAreaInsets();
	const { height } = useWindowDimensions();
	const bottom = insets.bottom + 20;

	return (
		<Modal
			visible={visible}
			transparent
			// A janela vai até as bordas, como o resto do app; as margens são as de `insets`.
			statusBarTranslucent
			navigationBarTranslucent
			animationType="fade"
			onRequestClose={onClose}
		>
			{/* Sobe a folha junto com o teclado, para o botão não ficar escondido atrás dele. */}
			<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
				<View className="flex-1 justify-end bg-backdrop">
					{/* Tocar fora fecha. O leitor de tela usa o botão de fechar. */}
					<Pressable
						className="absolute inset-0"
						onPress={onClose}
						accessible={false}
						importantForAccessibility="no"
					/>
					<View
						className="rounded-t-2xl border border-border-subtle bg-surface-primary"
						style={{ maxHeight: height * 0.88, flexShrink: 1 }}
					>
						{header ? <View className="px-5 pt-4">{header}</View> : null}
						<ScrollView
							key={contentKey}
							style={{ flexGrow: 0, flexShrink: 1 }}
							keyboardShouldPersistTaps="handled"
							contentContainerStyle={{
								gap: 16,
								paddingHorizontal: 20,
								paddingTop: header ? 12 : 20,
								paddingBottom: footer ? 16 : bottom,
							}}
						>
							{children}
						</ScrollView>
						{footer ? (
							<View
								className="gap-2 border-border-subtle border-t px-5 pt-3"
								style={{ paddingBottom: bottom }}
							>
								{footer}
							</View>
						) : null}
					</View>
				</View>
			</KeyboardAvoidingView>
		</Modal>
	);
}

export function SheetButton({
	label,
	onPress,
	tone,
	disabled,
	loading,
	testID,
}: {
	label: string;
	onPress: () => void;
	tone: "danger" | "ghost";
	disabled?: boolean;
	loading?: boolean;
	testID?: string;
}) {
	const isDanger = tone === "danger";
	return (
		<Pressable
			testID={testID}
			onPress={disabled ? undefined : onPress}
			disabled={disabled}
			accessibilityRole="button"
			accessibilityState={{ disabled: Boolean(disabled) }}
			className={`min-h-12 flex-row items-center justify-center gap-2 rounded-lg-card border px-4 ${
				isDanger ? "border-danger bg-danger" : "border-border-subtle"
			} ${disabled ? "opacity-45" : "active:opacity-80"}`}
		>
			{loading ? (
				<ActivityIndicator
					size="small"
					colorClassName="accent-accent-foreground"
				/>
			) : null}
			<AppText
				variant="heading"
				tone={isDanger ? "onAccent" : "secondary"}
				className="font-semibold text-[15px]"
			>
				{label}
			</AppText>
		</Pressable>
	);
}
