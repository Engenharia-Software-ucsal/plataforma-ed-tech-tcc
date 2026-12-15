import { type Href, useRouter } from "expo-router";
import { useAtomValue, useSetAtom } from "jotai";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import {
	Gauge,
	GraduationCap,
	type IconColor,
	Sparkles,
	TriangleAlert,
} from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import { NotificationRow } from "@/components/molecules/NotificationRow";
import type { NotificationIconName } from "@/features/notificacoes/notificacoes.model";
import { markNoticesSeenAtomAction, noticesAtom } from "@/state/notices";

const ICON_COLOR: Record<string, IconColor> = {
	accent: "accent",
	warning: "warning",
	danger: "danger",
};

function iconFor(name: NotificationIconName, color: IconColor) {
	switch (name) {
		case "sparkles":
			return <Sparkles size={16} color={color} />;
		case "triangle-alert":
			return <TriangleAlert size={16} color={color} />;
		case "graduation-cap":
			return <GraduationCap size={16} color={color} />;
		case "gauge":
			return <Gauge size={16} color={color} />;
	}
}

export function NotificacoesScreen() {
	const router = useRouter();
	const notifications = useAtomValue(noticesAtom);
	// Abrir a tela marca tudo como visto; estes continuam com a bolinha nesta visita.
	const [newIds] = useState(
		() => new Set(notifications.filter((n) => !n.read).map((n) => n.id)),
	);
	const markSeen = useSetAtom(markNoticesSeenAtomAction);

	useEffect(() => {
		markSeen();
	}, [markSeen]);

	return (
		<Container className="bg-surface-primary">
			<View className="gap-5 p-5">
				<BackHeader title="Avisos" onBack={() => router.back()} />

				{notifications.length === 0 && (
					<AppText variant="body" tone="muted" className="text-sm">
						Nenhum aviso por enquanto.
					</AppText>
				)}
				<View className="gap-2.5">
					{notifications.map((notification) => (
						<NotificationRow
							key={notification.id}
							icon={iconFor(
								notification.iconName,
								ICON_COLOR[notification.iconTone],
							)}
							iconTone={notification.iconTone}
							title={notification.title}
							description={notification.description}
							timeAgo={notification.timeAgo}
							read={notification.read && !newIds.has(notification.id)}
						/>
					))}
				</View>
				<AppButton
					variant="outline"
					label="Ajustar avisos no celular"
					onPress={() => router.push("/avisos-config" as Href)}
				/>
			</View>
		</Container>
	);
}
