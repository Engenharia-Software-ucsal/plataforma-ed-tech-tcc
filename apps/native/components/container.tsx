import type { PropsWithChildren, ReactNode, Ref } from "react";
import {
	ScrollView,
	type ScrollViewProps,
	View,
	type ViewProps,
} from "react-native";
import Animated, { type AnimatedProps } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cn } from "@/lib/cn";

const AnimatedView = Animated.createAnimatedComponent(View);

type Props = AnimatedProps<ViewProps> & {
	className?: string;
	isScrollable?: boolean;
	/** Tela da barra de abas: a barra já ocupa o espaço dos botões do celular. */
	insideTabs?: boolean;
	/** Fica preso embaixo, sempre à vista, enquanto o resto rola. */
	footer?: ReactNode;
	scrollRef?: Ref<ScrollView>;
	scrollViewProps?: Omit<ScrollViewProps, "contentContainerStyle">;
};

export function Container({
	children,
	className,
	isScrollable = true,
	insideTabs = false,
	footer,
	scrollRef,
	scrollViewProps,
	...props
}: PropsWithChildren<Props>) {
	const insets = useSafeAreaInsets();
	const bottom = insideTabs ? 0 : insets.bottom;
	// O espaço fica dentro da rolagem: do lado de fora ele vira uma faixa que corta o conteúdo.
	const contentBottom = footer ? 0 : bottom;

	return (
		<AnimatedView className={cn("flex-1 bg-background", className)} {...props}>
			{isScrollable ? (
				<ScrollView
					ref={scrollRef}
					contentContainerStyle={{
						flexGrow: 1,
						paddingTop: Math.max(insets.top, 12),
						paddingBottom: contentBottom,
					}}
					keyboardShouldPersistTaps="handled"
					{...scrollViewProps}
				>
					{children}
				</ScrollView>
			) : (
				<View
					className="flex-1"
					style={{ paddingTop: insets.top, paddingBottom: contentBottom }}
				>
					{children}
				</View>
			)}
			{footer ? (
				<View
					className="border-border-subtle border-t bg-surface-primary px-5 pt-3"
					style={{ paddingBottom: bottom + 8 }}
				>
					{footer}
				</View>
			) : null}
		</AnimatedView>
	);
}
