import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { SegmentedFilter } from "@/components/molecules/SegmentedFilter";
import {
	RadioRow,
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import {
	CERTAINTY_LABEL,
	CERTAINTY_MEANING,
	CERTAINTY_OPTIONS,
} from "@/features/quiz/quiz.model";
import type { Certainty } from "@/utils/trpc";

export function CertaintyPicker({
	value,
	onChange,
	explain,
	large,
}: {
	value: Certainty | null;
	onChange: (value: Certainty | null) => void;
	/** Diz o que cada escolha significa e para que serve. */
	explain: boolean;
	/** Uma opção por linha, ocupando a largura toda. */
	large: boolean;
}) {
	return (
		<View className="gap-2.5">
			<SectionTitle>Quanta certeza você tem?</SectionTitle>
			{explain ? (
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					Isto não muda seus acertos. Serve para o app saber o que vale rever.
				</AppText>
			) : null}
			{explain || large ? (
				<SettingsCard>
					{CERTAINTY_OPTIONS.map((option) => (
						<RadioRow
							key={option}
							testID={`certeza-${option}`}
							title={CERTAINTY_LABEL[option]}
							description={explain ? CERTAINTY_MEANING[option] : undefined}
							selected={value === option}
							onPress={() => onChange(option)}
						/>
					))}
				</SettingsCard>
			) : (
				<SegmentedFilter
					options={CERTAINTY_OPTIONS.map((c) => CERTAINTY_LABEL[c])}
					value={value ? CERTAINTY_LABEL[value] : ""}
					onChange={(label) =>
						onChange(
							CERTAINTY_OPTIONS.find((c) => CERTAINTY_LABEL[c] === label) ??
								null,
						)
					}
				/>
			)}
		</View>
	);
}
