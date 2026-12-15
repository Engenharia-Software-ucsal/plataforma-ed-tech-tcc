import { Text, type TextProps } from "react-native";
import { cn } from "@/lib/cn";

type Variant = "heading" | "body" | "caption" | "mono";
type Tone =
	| "primary"
	| "secondary"
	| "muted"
	| "accent"
	| "onAccent"
	| "success"
	| "warning"
	| "danger";

const VARIANT_CLASS: Record<Variant, string> = {
	heading: "font-heading",
	body: "font-body",
	caption: "font-caption",
	mono: "font-mono",
};

/** Com só duas espessuras, Atkinson e Geist Mono usam o negrito também no semibold. */
const WEIGHT_CLASS: Record<Variant, { semibold: string; bold: string }> = {
	heading: { semibold: "font-heading-semibold", bold: "font-heading-bold" },
	body: { semibold: "font-body-bold", bold: "font-body-bold" },
	caption: { semibold: "font-body-bold", bold: "font-body-bold" },
	mono: { semibold: "font-mono-bold", bold: "font-mono-bold" },
};

/**
 * No Android, `font-bold` sobre uma fonte carregada pelo app cai na fonte do sistema. Aqui o
 * peso vira a família certa, e a classe de peso sai.
 */
export function fontClass(variant: Variant, className = ""): string {
	const weight = /(?:^|\s)font-(semibold|bold)(?=\s|$)/.exec(className)?.[1];
	if (!weight) return cn(VARIANT_CLASS[variant], className);
	const rest = className.replace(/(^|\s)font-(?:semibold|bold)(?=\s|$)/g, "$1");
	return cn(WEIGHT_CLASS[variant][weight as "semibold" | "bold"], rest);
}

const TONE_CLASS: Record<Tone, string> = {
	primary: "text-foreground-primary",
	secondary: "text-foreground-secondary",
	muted: "text-foreground-muted",
	accent: "text-accent-primary",
	onAccent: "text-accent-foreground",
	success: "text-success",
	warning: "text-warning",
	danger: "text-danger",
};

export type AppTextProps = TextProps & {
	variant?: Variant;
	tone?: Tone;
	className?: string;
};

export function AppText({
	variant = "heading",
	tone = "primary",
	className,
	children,
	...props
}: AppTextProps) {
	return (
		<Text
			className={cn(TONE_CLASS[tone], fontClass(variant, className))}
			{...props}
		>
			{children}
		</Text>
	);
}
