import { Pressable, View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { ChevronRight } from "@/components/atoms/icons";
import {
	type ReviewItem,
	reviewReason,
} from "@/features/revisar/revisar.model";

export type ReviewCardProps = {
	item: ReviewItem;
	questions: number;
	/** Só um cartão por tela leva destaque: é ele que diz por onde começar. */
	highlighted?: boolean;
	onStart: () => void;
};

export function ReviewCard({
	item,
	questions,
	highlighted = false,
	onStart,
}: ReviewCardProps) {
	const testID = `review-${item.classSessionId}`;

	if (!highlighted) {
		return (
			<Pressable
				testID={testID}
				onPress={onStart}
				accessibilityRole="button"
				accessibilityLabel={`Começar quiz de ${item.subject}. ${reviewReason(item)}`}
				className="min-h-16 flex-row items-center gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4 active:opacity-80"
			>
				<View className="flex-1 gap-0.5">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-[15px]"
					>
						{item.subject}
					</AppText>
					<AppText variant="body" tone="muted" className="text-sm">
						{reviewReason(item)}
					</AppText>
				</View>
				<ChevronRight size={18} color="muted" />
			</Pressable>
		);
	}

	return (
		<View
			testID={testID}
			className="gap-4 rounded-lg-card border-2 border-accent-primary bg-surface-secondary p-5"
		>
			<View className="gap-1">
				<AppText
					variant="body"
					tone="accent"
					className="font-semibold text-[13px]"
				>
					Comece por aqui
				</AppText>
				<AppText
					variant="heading"
					tone="primary"
					className="font-semibold text-xl"
				>
					{item.subject}
				</AppText>
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					{reviewReason(item)}
				</AppText>
				<AppText variant="body" tone="muted" className="text-sm">
					{questions} perguntas
				</AppText>
			</View>
			<AppButton
				testID={`${testID}-comecar`}
				label="Começar"
				accessibilityLabel={`Começar quiz de ${item.subject}`}
				onPress={onStart}
			/>
		</View>
	);
}
