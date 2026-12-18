import { useAtom, useAtomValue } from "jotai";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { SectionTitle } from "@/components/molecules/SettingsList";
import { cn } from "@/lib/cn";
import { supportsAtom } from "@/state/learning";
import {
	QUIZ_LENGTH_LABEL,
	QUIZ_LENGTHS,
	quizLengthAtom,
	quizLengthPreferenceAtom,
} from "@/state/quiz-length";

/** Quantas perguntas cada quiz tem. A escolha vale para todos os quizzes. */
export function QuizLengthPicker() {
	const [length, setLength] = useAtom(quizLengthAtom);
	const { chosen } = useAtomValue(quizLengthPreferenceAtom);
	const { oneAtATime } = useAtomValue(supportsAtom);

	return (
		<View className="gap-2.5">
			<SectionTitle>Perguntas por quiz</SectionTitle>
			<View className="flex-row gap-2" accessibilityRole="radiogroup">
				{QUIZ_LENGTHS.map((option) => {
					const active = option === length;
					const tone = active ? "onAccent" : "secondary";
					return (
						<Pressable
							key={option}
							testID={`perguntas-${option}`}
							onPress={() => setLength(option)}
							accessibilityRole="radio"
							accessibilityLabel={`${QUIZ_LENGTH_LABEL[option]}, ${option} perguntas`}
							accessibilityState={{ checked: active }}
							className={cn(
								"min-h-14 flex-1 items-center justify-center rounded-sm-card border py-2",
								active
									? "border-accent-primary bg-accent-primary"
									: "border-border-subtle bg-surface-secondary",
							)}
						>
							<AppText
								variant="heading"
								tone={tone}
								className="font-bold text-base"
							>
								{option}
							</AppText>
							<AppText variant="caption" tone={tone} className="text-[13px]">
								{QUIZ_LENGTH_LABEL[option]}
							</AppText>
						</Pressable>
					);
				})}
			</View>
			<AppText variant="body" tone="muted" className="text-sm">
				{chosen === null && oneAtATime
					? "Sugerimos 3 porque “Um quiz por vez” está ligado. Pode mudar."
					: "Vale para todos os quizzes."}
			</AppText>
		</View>
	);
}
