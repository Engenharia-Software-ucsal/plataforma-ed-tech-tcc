import { useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Lightbulb } from "@/components/atoms/icons";
import { StudyText } from "@/components/atoms/StudyText";

/** Pista para lembrar, aberta só a pedido: tentar sozinho antes é o que ajuda a fixar. */
export function QuizHint({ text }: { text: string }) {
	const [open, setOpen] = useState(false);
	if (!open) {
		return (
			<AppButton
				testID="quiz-dica"
				variant="outline"
				label="Quero uma dica"
				icon={<Lightbulb size={16} color="foreground" />}
				onPress={() => setOpen(true)}
			/>
		);
	}
	return (
		<View
			accessibilityLiveRegion="polite"
			className="gap-1 rounded-lg-card border border-border-subtle bg-surface-secondary p-4"
		>
			<AppText variant="body" tone="accent" className="font-semibold text-sm">
				Dica
			</AppText>
			<StudyText variant="body" tone="primary" className="text-[15px]">
				{text}
			</StudyText>
		</View>
	);
}
