import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { CircleCheckBig } from "@/components/atoms/icons";
import { StudyText } from "@/components/atoms/StudyText";
import { cn } from "@/lib/cn";

export type QuizOptionRowProps = {
	letter: string;
	text: string;
	selected: boolean;
	onPress: () => void;
	/** Área de toque maior (apoio "Botões maiores"). */
	large?: boolean;
	testID?: string;
};

export function QuizOptionRow({
	letter,
	text,
	selected,
	onPress,
	large = false,
	testID,
}: QuizOptionRowProps) {
	return (
		<Pressable
			testID={testID}
			onPress={onPress}
			accessibilityRole="radio"
			accessibilityState={{ checked: selected }}
			className={cn(
				"flex-row items-center gap-3 rounded-lg-card border",
				large ? "min-h-20 p-5" : "min-h-12 px-3.5 py-2.5",
				selected
					? "border-accent-primary bg-accent-light"
					: "border-border-subtle bg-surface-secondary",
			)}
		>
			<View
				className={cn(
					"h-[26px] w-[26px] items-center justify-center rounded-sm-card",
					selected ? "bg-accent-primary" : "bg-border-subtle",
				)}
			>
				<AppText
					variant="mono"
					tone={selected ? "onAccent" : "muted"}
					className="font-bold text-xs"
				>
					{letter}
				</AppText>
			</View>
			<StudyText
				variant="body"
				tone="primary"
				className={cn("flex-1 text-[15px]", selected && "font-semibold")}
			>
				{text}
			</StudyText>
			{selected && <CircleCheckBig size={18} color="accent" />}
		</Pressable>
	);
}
