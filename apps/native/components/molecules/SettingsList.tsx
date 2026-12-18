import { Children, type ReactNode } from "react";
import { Pressable, Switch, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Check, ChevronRight } from "@/components/atoms/icons";

/** Linhas de ajuste dentro de um cartão, com divisória entre elas. */
export function SettingsCard({ children }: { children: ReactNode }) {
	return (
		<View className="overflow-hidden rounded-lg-card border border-border-subtle bg-surface-secondary">
			{Children.toArray(children).map((child, index) => (
				<View
					// biome-ignore lint/suspicious/noArrayIndexKey: a ordem das linhas é fixa
					key={index}
					className={index > 0 ? "border-border-subtle border-t" : ""}
				>
					{child}
				</View>
			))}
		</View>
	);
}

export function SectionTitle({ children }: { children: string }) {
	return (
		<AppText
			variant="heading"
			tone="primary"
			className="font-semibold text-base"
			accessibilityRole="header"
		>
			{children}
		</AppText>
	);
}

function RowText({
	title,
	description,
}: {
	title: string;
	description?: string;
}) {
	return (
		<View className="flex-1 gap-0.5">
			<AppText variant="body" tone="primary" className="text-[15px]">
				{title}
			</AppText>
			{description ? (
				<AppText variant="body" tone="muted" className="text-[13px] leading-5">
					{description}
				</AppText>
			) : null}
		</View>
	);
}

const ROW = "min-h-14 flex-row items-center gap-3 px-4 py-3";

export function LinkRow({
	title,
	description,
	icon,
	right,
	onPress,
	testID,
}: {
	title: string;
	description?: string;
	icon?: ReactNode;
	/** No lugar da seta. */
	right?: ReactNode;
	onPress: () => void;
	testID?: string;
}) {
	return (
		<Pressable
			testID={testID}
			onPress={onPress}
			accessibilityRole="button"
			className={`${ROW} active:opacity-80`}
		>
			{icon}
			<RowText title={title} description={description} />
			{right ?? <ChevronRight size={18} color="muted" />}
		</Pressable>
	);
}

export function SwitchRow({
	title,
	description,
	value,
	onChange,
	testID,
}: {
	title: string;
	description?: string;
	value: boolean;
	onChange: (value: boolean) => void;
	testID?: string;
}) {
	return (
		<View className={ROW}>
			<RowText title={title} description={description} />
			<Switch
				testID={testID}
				value={value}
				onValueChange={onChange}
				accessibilityLabel={title}
				trackColorOnClassName="accent-accent-primary"
				trackColorOffClassName="accent-border-subtle"
				thumbColorClassName={
					value ? "accent-surface-secondary" : "accent-foreground-muted"
				}
			/>
		</View>
	);
}

/** Uma opção entre várias: a marca redonda mostra qual está valendo. */
export function RadioRow({
	title,
	description,
	selected,
	onPress,
	disabled,
	testID,
}: {
	title: string;
	description?: string;
	selected: boolean;
	onPress: () => void;
	disabled?: boolean;
	testID?: string;
}) {
	return (
		<Pressable
			testID={testID}
			onPress={onPress}
			disabled={disabled}
			accessibilityRole="radio"
			accessibilityState={{ checked: selected, disabled: Boolean(disabled) }}
			className={`${ROW} active:opacity-80`}
		>
			<View
				className={`h-5 w-5 items-center justify-center rounded-full border-2 ${
					selected ? "border-accent-primary" : "border-foreground-muted"
				}`}
			>
				{selected ? (
					<View className="h-2.5 w-2.5 rounded-full bg-accent-primary" />
				) : null}
			</View>
			<RowText title={title} description={description} />
		</Pressable>
	);
}

/** Uma opção que pode ser marcada junto com outras. */
export function CheckRow({
	title,
	description,
	checked,
	onPress,
	testID,
}: {
	title: string;
	description?: string;
	checked: boolean;
	onPress: () => void;
	testID?: string;
}) {
	return (
		<Pressable
			testID={testID}
			onPress={onPress}
			accessibilityRole="checkbox"
			accessibilityState={{ checked }}
			className={`${ROW} active:opacity-80`}
		>
			<View
				className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
					checked
						? "border-accent-primary bg-accent-primary"
						: "border-foreground-muted"
				}`}
			>
				{checked ? <Check size={15} color="onAccent" /> : null}
			</View>
			<RowText title={title} description={description} />
		</Pressable>
	);
}
