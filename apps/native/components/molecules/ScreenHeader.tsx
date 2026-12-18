import { type Href, useRouter } from "expo-router";
import { useAtomValue } from "jotai";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Bell, User } from "@/components/atoms/icons";
import { GuideButton } from "@/features/ajuda/GuideButton";
import type { GuideId } from "@/features/ajuda/guides";
import { currentUserAtom } from "@/state/auth";
import { unreadNoticesCountAtom } from "@/state/notices";

const MAX_COUNT = 9;

function initialsOf(name: string): string {
	return name
		.split(" ")
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

/** Topo das telas da barra: título à esquerda, avisos e perfil sempre no mesmo lugar. */
export function ScreenHeader({
	title,
	subtitle,
	guide,
}: {
	title: string;
	subtitle?: string;
	/** Mostra o "?" com as dicas desta tela. */
	guide?: GuideId;
}) {
	const router = useRouter();
	const unread = useAtomValue(unreadNoticesCountAtom);
	const user = useAtomValue(currentUserAtom);
	const initials = user ? initialsOf(user.name) : "";

	return (
		<View className="flex-row items-start justify-between gap-3">
			<View className="flex-1 gap-0.5">
				<AppText
					variant="heading"
					tone="primary"
					className="font-bold text-[28px]"
					accessibilityRole="header"
				>
					{title}
				</AppText>
				{subtitle ? (
					<AppText variant="body" tone="muted" className="text-sm">
						{subtitle}
					</AppText>
				) : null}
			</View>
			<View className="flex-row items-center gap-1">
				{guide ? <GuideButton guide={guide} /> : null}
				<Pressable
					testID="header-avisos"
					onPress={() => router.push("/notificacoes")}
					accessibilityRole="button"
					accessibilityLabel={
						unread > 0
							? `Avisos, ${unread} ${unread === 1 ? "novo" : "novos"}`
							: "Avisos"
					}
					className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
				>
					<Bell size={22} color="foreground" />
					{unread > 0 ? (
						<View className="absolute top-0.5 right-0 min-w-5 items-center rounded-full bg-accent-primary px-1 py-px">
							<AppText
								testID="header-avisos-count"
								variant="caption"
								tone="onAccent"
								className="font-bold text-[11px]"
							>
								{unread > MAX_COUNT ? `${MAX_COUNT}+` : unread}
							</AppText>
						</View>
					) : null}
				</Pressable>
				<Pressable
					testID="header-perfil"
					onPress={() => router.push("/perfil" as Href)}
					accessibilityRole="button"
					accessibilityLabel="Seu perfil"
					className="h-11 w-11 items-center justify-center active:opacity-70"
				>
					<View className="h-9 w-9 items-center justify-center rounded-full bg-accent-light">
						{initials ? (
							<AppText
								variant="heading"
								tone="accent"
								className="font-semibold text-xs"
							>
								{initials}
							</AppText>
						) : (
							<User size={18} color="accent" />
						)}
					</View>
				</Pressable>
			</View>
		</View>
	);
}
