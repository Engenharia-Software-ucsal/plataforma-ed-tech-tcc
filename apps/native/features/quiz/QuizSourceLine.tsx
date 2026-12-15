import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { FileText } from "@/components/atoms/icons";

/** O documento de onde a pergunta saiu. */
export function QuizSourceLine({ title }: { title: string }) {
	return (
		<View className="flex-row items-center gap-2">
			<FileText size={18} color="accent" />
			<AppText
				variant="body"
				tone="secondary"
				className="flex-1 text-sm leading-5"
			>
				Fonte: {title}
			</AppText>
		</View>
	);
}
