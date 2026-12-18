import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";

export type StateCardProps = {
	title: string;
	message: string;
	actionLabel?: string;
	onAction?: () => void;
};

/** Explica por que não há nada a fazer aqui e, se couber, oferece uma única saída. */
export function StateCard({
	title,
	message,
	actionLabel,
	onAction,
}: StateCardProps) {
	return (
		<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-5">
			<AppText
				variant="heading"
				tone="primary"
				className="font-semibold text-lg"
			>
				{title}
			</AppText>
			<AppText
				variant="body"
				tone="secondary"
				className="text-[15px] leading-6"
			>
				{message}
			</AppText>
			{actionLabel && onAction ? (
				<AppButton label={actionLabel} variant="outline" onPress={onAction} />
			) : null}
		</View>
	);
}
