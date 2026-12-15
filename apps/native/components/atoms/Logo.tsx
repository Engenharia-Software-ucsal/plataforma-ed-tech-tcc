import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { useReduceMotion } from "@/state/learning";

/**
 * Marca do app: um "E" com a barra do meio solta. O vazio é a parte que a IA
 * não preenche; quem completa é o aluno.
 */
export function Logo({ size = 72 }: Readonly<{ size?: number }>) {
	const [tile, letter, bar] = useCSSVariable([
		"--color-accent-primary",
		"--color-accent-foreground",
		"--color-brand-gold",
	]) as Array<string | undefined>;

	return (
		<Svg
			width={size}
			height={size}
			viewBox="0 0 96 96"
			accessibilityRole="image"
			accessibilityLabel="Logo da Plataforma EdTech"
		>
			<Rect width={96} height={96} rx={20} fill={tile} />
			<Path d="M26 22H70V35H39V61H70V74H26Z" fill={letter} />
			<Rect x={49} y={42} width={21} height={12} fill={bar} />
		</Svg>
	);
}

const SNAP_DELAY_MS = 250;
const SNAP_MS = 450;

/**
 * A mesma marca com a barra encostada: aparece quando o aluno termina um quiz.
 * A barra se fecha uma vez; com "reduzir movimento" ligado, já aparece fechada.
 */
export function CompletedLogo({ size = 112 }: Readonly<{ size?: number }>) {
	const bar = useCSSVariable("--color-brand-gold") as string | undefined;
	const progress = useRef(new Animated.Value(0)).current;
	const unit = size / 96;

	const reduceMotion = useReduceMotion();

	useEffect(() => {
		if (reduceMotion === null) return;
		if (reduceMotion) {
			progress.setValue(1);
			return;
		}
		const animation = Animated.timing(progress, {
			toValue: 1,
			duration: SNAP_MS,
			delay: SNAP_DELAY_MS,
			useNativeDriver: true,
		});
		animation.start();
		return () => animation.stop();
	}, [progress, reduceMotion]);

	return (
		<View testID="logo-completa" style={{ width: size, height: size }}>
			<Logo size={size} />
			<Animated.View
				style={{
					position: "absolute",
					left: 39 * unit,
					top: 42 * unit,
					// Um pouco mais larga que o vão, para não sobrar uma linha entre as partes.
					width: 11 * unit,
					height: 12 * unit,
					backgroundColor: bar,
					transformOrigin: "right",
					transform: [{ scaleX: progress }],
				}}
			/>
		</View>
	);
}
