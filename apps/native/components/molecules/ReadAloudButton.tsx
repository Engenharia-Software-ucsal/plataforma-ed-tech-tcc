import { useAtomValue } from "jotai";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Square, Volume2 } from "@/components/atoms/icons";
import { useReadAloud } from "@/hooks/useReadAloud";
import { supportsAtom } from "@/state/learning";

/** "Ouvir". Só aparece para quem ligou o apoio e num celular que sabe ler em voz alta. */
export function ReadAloudButton({
	text,
	label = "Ouvir",
	testID = "ouvir",
}: {
	text: string;
	label?: string;
	testID?: string;
}) {
	const { readAloud } = useAtomValue(supportsAtom);
	const { available, speaking, failed, toggle } = useReadAloud(text);
	if (!readAloud || !available) return null;

	return (
		<View className="gap-1.5">
			<AppButton
				testID={testID}
				variant="outline"
				label={speaking ? "Parar de ouvir" : label}
				icon={
					speaking ? (
						<Square size={16} color="danger" />
					) : (
						<Volume2 size={16} color="foreground" />
					)
				}
				onPress={toggle}
			/>
			{failed ? (
				<AppText
					accessibilityLiveRegion="polite"
					variant="body"
					tone="danger"
					className="text-sm"
				>
					Não deu para ler em voz alta. Veja se há uma voz em português nos
					ajustes do celular.
				</AppText>
			) : null}
		</View>
	);
}
