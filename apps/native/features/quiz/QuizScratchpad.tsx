import { useState } from "react";
import { TextInput, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { SectionTitle } from "@/components/molecules/SettingsList";

/** Espaço para escrever os passos em vez de guardar de cabeça. Some ao conferir. */
export function QuizScratchpad() {
	const [text, setText] = useState("");
	return (
		<View className="gap-2">
			<SectionTitle>Rascunho</SectionTitle>
			<AppText variant="body" tone="secondary" className="text-sm leading-5">
				Anote contas e passos. Só você vê, e ele some depois de conferir.
			</AppText>
			<TextInput
				testID="quiz-rascunho"
				accessibilityLabel="Rascunho"
				value={text}
				onChangeText={setText}
				multiline
				textAlignVertical="top"
				className="min-h-24 rounded-lg-card border border-border-subtle bg-surface-secondary p-3 text-[17px] text-foreground-primary leading-7"
			/>
		</View>
	);
}
