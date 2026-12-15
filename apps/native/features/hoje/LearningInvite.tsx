import { type Href, useRouter } from "expo-router";
import { useAtom } from "jotai";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { learningPreferencesAtom } from "@/state/learning";

/** Convite único para "Meu jeito de aprender". Some ao responder ou ao dispensar. */
export function LearningInvite() {
	const router = useRouter();
	const [preferences, setPreferences] = useAtom(learningPreferencesAtom);
	if (preferences.neurodivergent !== null || preferences.inviteDismissed) {
		return null;
	}

	return (
		<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
			<View className="gap-1">
				<AppText
					variant="heading"
					tone="primary"
					className="font-semibold text-base"
				>
					O app pode se ajustar a você
				</AppText>
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					TDAH, autismo, dislexia ou só um jeito próprio de estudar: conte o que
					ajuda. Fica só neste celular.
				</AppText>
			</View>
			<View className="flex-row gap-2.5">
				<View className="flex-1">
					<AppButton
						testID="convite-agora-nao"
						variant="outline"
						label="Agora não"
						onPress={() => setPreferences({ inviteDismissed: true })}
					/>
				</View>
				<View className="flex-1">
					<AppButton
						testID="convite-ajustar"
						variant="outline"
						label="Ajustar"
						onPress={() => router.push("/meu-jeito" as Href)}
					/>
				</View>
			</View>
		</View>
	);
}
