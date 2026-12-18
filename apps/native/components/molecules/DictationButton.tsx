import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Mic, Square } from "@/components/atoms/icons";
import { useDictation } from "@/hooks/useDictation";

/** "Falar em vez de escrever". Não aparece se o celular não souber reconhecer voz. */
export function DictationButton({
	onText,
	disabled,
}: {
	onText: (text: string) => void;
	disabled?: boolean;
}) {
	const { available, listening, partial, error, toggle } = useDictation(onText);
	if (!available) return null;

	return (
		<View className="gap-1.5">
			<AppButton
				testID="ditado"
				variant="outline"
				label={listening ? "Parar de ouvir" : "Falar em vez de escrever"}
				icon={
					listening ? (
						<Square size={16} color="danger" />
					) : (
						<Mic size={16} color="foreground" />
					)
				}
				onPress={toggle}
				disabled={disabled}
			/>
			<AppText
				accessibilityLiveRegion="polite"
				variant="body"
				tone={error ? "danger" : "muted"}
				className="text-sm leading-5"
			>
				{error ??
					(listening
						? partial || "Ouvindo… pode fazer pausas."
						: "A voz vira texto pelo serviço do celular. O app não guarda o áudio.")}
			</AppText>
		</View>
	);
}
