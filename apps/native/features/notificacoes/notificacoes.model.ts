export type NotificationIconName =
	| "sparkles"
	| "triangle-alert"
	| "graduation-cap"
	| "gauge";

export type NotificationItem = {
	id: string;
	iconName: NotificationIconName;
	iconTone: "accent" | "warning" | "danger";
	title: string;
	description: string;
	timeAgo: string;
	/** Quando chegou ao app (ISO). Usado para saber o que já foi visto. */
	createdAt?: string;
	read: boolean;
};
