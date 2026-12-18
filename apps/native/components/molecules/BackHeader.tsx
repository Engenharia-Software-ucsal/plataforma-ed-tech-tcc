import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { ChevronLeft } from "@/components/atoms/icons";
import { GuideButton } from "@/features/ajuda/GuideButton";
import type { GuideId } from "@/features/ajuda/guides";

/** Topo das telas abertas por cima das abas. */
export function BackHeader({
	title,
	onBack,
	guide,
}: {
	title: string;
	onBack?: () => void;
	/** Mostra o "?" com as dicas desta tela. */
	guide?: GuideId;
}) {
	return (
		<View className="flex-row items-center gap-3">
			<Pressable
				testID="back-button"
				onPress={onBack}
				accessibilityRole="button"
				accessibilityLabel="Voltar"
				className="h-11 w-11 items-center justify-center rounded-lg-card border border-border-subtle bg-surface-secondary"
			>
				<ChevronLeft size={18} color="foreground" />
			</Pressable>
			<AppText
				variant="heading"
				tone="primary"
				className="flex-1 font-bold text-lg"
				accessibilityRole="header"
			>
				{title}
			</AppText>
			{guide ? <GuideButton guide={guide} /> : null}
		</View>
	);
}
