import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { WEEKDAY_LONG, WEEKDAY_SHORT } from "@/features/aulas/schedule";
import { cn } from "@/lib/cn";

export function WeekdayPicker({
	value,
	onChange,
}: {
	value: number[];
	onChange: (weekdays: number[]) => void;
}) {
	const toggle = (day: number) =>
		onChange(
			value.includes(day)
				? value.filter((other) => other !== day)
				: [...value, day].sort((a, b) => a - b),
		);

	return (
		<View className="gap-1.5">
			<AppText
				variant="body"
				tone="primary"
				className="font-semibold text-[13px]"
			>
				Dias da aula
			</AppText>
			<View className="flex-row gap-1">
				{WEEKDAY_SHORT.map((label, day) => {
					const active = value.includes(day);
					return (
						<Pressable
							key={label}
							testID={`weekday-${day}`}
							onPress={() => toggle(day)}
							accessibilityRole="checkbox"
							accessibilityState={{ checked: active }}
							accessibilityLabel={WEEKDAY_LONG[day]}
							className={cn(
								"min-h-11 flex-1 items-center justify-center rounded-sm-card border",
								active
									? "border-accent-primary bg-accent-primary"
									: "border-border-subtle bg-surface-primary",
							)}
						>
							<AppText
								variant="caption"
								tone={active ? "onAccent" : "muted"}
								className="font-semibold text-[13px]"
							>
								{label}
							</AppText>
						</Pressable>
					);
				})}
			</View>
		</View>
	);
}
