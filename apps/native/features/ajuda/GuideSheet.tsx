import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { IconBadge } from "@/components/atoms/IconBadge";
import { BottomSheet, SheetButton } from "@/components/molecules/BottomSheet";
import { ReadAloudButton } from "@/components/molecules/ReadAloudButton";
import { GUIDE_ICONS } from "@/features/ajuda/guide-icons";
import {
	GUIDES,
	type Guide,
	type GuideId,
	guideToSpeech,
} from "@/features/ajuda/guides";

/** As dicas de uma tela. Monte só enquanto estiver aberta. */
export function GuideSheet({
	guide: id,
	onClose,
	onMute,
}: {
	guide: GuideId;
	onClose: () => void;
	/** Presente só quando as dicas abriram sozinhas. */
	onMute?: () => void;
}) {
	const guide: Guide = GUIDES[id];
	return (
		<BottomSheet
			visible
			onClose={onClose}
			header={
				<View testID={`dicas-${id}`} className="gap-0.5">
					<AppText
						variant="heading"
						tone="primary"
						className="font-bold text-xl"
						accessibilityRole="header"
					>
						{`Como usar: ${guide.screen}`}
					</AppText>
					<AppText variant="body" tone="secondary" className="text-[15px]">
						{guide.purpose}
					</AppText>
				</View>
			}
			footer={
				<>
					<AppButton testID="dicas-entendi" label="Entendi" onPress={onClose} />
					{onMute ? (
						<SheetButton
							testID="dicas-silenciar"
							label="Não abrir dicas sozinhas"
							tone="ghost"
							onPress={onMute}
						/>
					) : null}
				</>
			}
		>
			{guide.tips.map((tip) => {
				const Icon = GUIDE_ICONS[tip.icon];
				return (
					<View key={tip.title} className="flex-row items-start gap-3">
						<IconBadge
							icon={<Icon size={20} color="accent" />}
							tone="accent"
							className="h-10 w-10"
						/>
						<View className="flex-1 gap-0.5">
							<AppText
								variant="body"
								tone="primary"
								className="font-bold text-[15px]"
							>
								{tip.title}
							</AppText>
							<AppText
								variant="body"
								tone="secondary"
								className="text-[15px] leading-6"
							>
								{tip.text}
							</AppText>
						</View>
					</View>
				);
			})}
			<ReadAloudButton
				testID="dicas-ouvir"
				label="Ouvir as dicas"
				text={guideToSpeech(id)}
			/>
			{onMute ? (
				<AppText variant="body" tone="muted" className="text-sm leading-5">
					Para ver de novo, toque no “?” no topo da tela.
				</AppText>
			) : null}
		</BottomSheet>
	);
}
