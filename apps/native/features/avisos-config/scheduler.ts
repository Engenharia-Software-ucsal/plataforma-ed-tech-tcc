import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";
import type { PlannedNotice } from "@/features/avisos-config/plan";

const CHANNEL_ID = "avisos";

/**
 * A biblioteca tem código nativo. Um build antigo do app não a tem, e importá-la ali
 * derrubaria o app; por isso confere antes e só então carrega.
 */
async function loadNotifications() {
	if (!requireOptionalNativeModule("ExpoNotificationScheduler")) return null;
	return import("expo-notifications");
}

export type PermissionResult = "granted" | "denied" | "unavailable";

export async function requestNoticePermission(): Promise<PermissionResult> {
	const notifications = await loadNotifications();
	if (!notifications) return "unavailable";
	if (Platform.OS === "android") {
		// No Android 13 ou mais novo, o pedido só aparece se já existir um canal.
		await notifications.setNotificationChannelAsync(CHANNEL_ID, {
			name: "Aulas e revisões",
			importance: notifications.AndroidImportance.DEFAULT,
		});
	}
	const { granted } = await notifications.requestPermissionsAsync();
	return granted ? "granted" : "denied";
}

export async function getNoticePermission(): Promise<PermissionResult> {
	const notifications = await loadNotifications();
	if (!notifications) return "unavailable";
	const { granted } = await notifications.getPermissionsAsync();
	return granted ? "granted" : "denied";
}

let queue: Promise<void> = Promise.resolve();

/** Troca tudo o que estava agendado pelo plano novo, uma chamada de cada vez. */
export function replaceScheduledNotices(
	planned: PlannedNotice[],
): Promise<void> {
	queue = queue
		.then(async () => {
			const notifications = await loadNotifications();
			if (!notifications) return;
			await notifications.cancelAllScheduledNotificationsAsync();
			for (const { date, title, body } of planned) {
				await notifications.scheduleNotificationAsync({
					content: { title, body },
					trigger: {
						type: notifications.SchedulableTriggerInputTypes.DATE,
						date,
						channelId: CHANNEL_ID,
					},
				});
			}
		})
		.catch((err) => {
			console.warn(
				"[avisos] não foi possível agendar:",
				err instanceof Error ? err.message : err,
			);
		});
	return queue;
}
