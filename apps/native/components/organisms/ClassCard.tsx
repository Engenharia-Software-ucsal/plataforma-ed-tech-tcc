import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import {
	ChevronRight,
	ClipboardList,
	Clock3,
	MapPin,
} from "@/components/atoms/icons";
import type { ClassSession } from "@/features/aulas/aulas.model";
import { roomLabel, scheduleLabel } from "@/features/aulas/schedule";

export type ClassCardProps = {
	session: ClassSession;
	/** "hoje", "amanhã"...: destaca o cartão como a próxima aula. */
	next?: string;
	/** Entregas que faltam nesta semana. */
	dueCount?: number;
	onPress?: () => void;
};

function Line({
	icon,
	tone = "secondary",
	children,
}: {
	icon: ReactNode;
	tone?: "secondary" | "muted" | "warning";
	children: string;
}) {
	return (
		<View className="flex-row items-center gap-2">
			{icon}
			<AppText
				variant="body"
				tone={tone}
				className={`flex-1 text-sm ${tone === "warning" ? "font-semibold" : ""}`}
			>
				{children}
			</AppText>
		</View>
	);
}

export function ClassCard({
	session,
	next,
	dueCount = 0,
	onPress,
}: ClassCardProps) {
	const schedule = scheduleLabel(session);
	const room = roomLabel(session.room);

	return (
		<Pressable
			testID={next ? "next-class" : `class-${session.id}`}
			onPress={onPress}
			accessibilityRole="button"
			className={`flex-row items-center gap-3 rounded-lg-card border p-4 active:opacity-80 ${
				next
					? "border-accent-primary bg-accent-light"
					: "border-border-subtle bg-surface-secondary"
			}`}
		>
			<View className="flex-1 gap-1.5">
				{next ? (
					<AppText variant="body" tone="accent" className="font-bold text-sm">
						{next === "agora"
							? "Aula acontecendo agora"
							: `Próxima aula: ${next}`}
					</AppText>
				) : null}
				<AppText
					variant="heading"
					tone="primary"
					className={`font-semibold ${next ? "text-xl" : "text-[17px]"}`}
				>
					{session.subject}
				</AppText>
				<Line
					icon={<Clock3 size={16} color="muted" />}
					tone={schedule ? "secondary" : "muted"}
				>
					{schedule ?? "Dia e horário não informados"}
				</Line>
				{room ? (
					<Line icon={<MapPin size={16} color="muted" />}>{room}</Line>
				) : null}
				{dueCount > 0 ? (
					<Line
						icon={<ClipboardList size={16} color="warning" />}
						tone="warning"
					>
						{dueCount === 1
							? "1 entrega nesta semana"
							: `${dueCount} entregas nesta semana`}
					</Line>
				) : null}
			</View>
			<ChevronRight size={20} color="muted" />
		</Pressable>
	);
}
