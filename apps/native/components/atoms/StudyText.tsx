import { useAtomValue } from "jotai";
import { AppText, type AppTextProps } from "@/components/atoms/AppText";
import { supportsAtom } from "@/state/learning";

export const COMFORTABLE = { fontSize: 18, lineHeight: 30, letterSpacing: 0.4 };

/**
 * Espaço maior entre letras só ajuda se o espaço entre palavras crescer junto. O React
 * Native não tem `wordSpacing`, então cada espaço vira dois.
 */
export function widenWords(text: string): string {
	return text.replace(/ +/g, "  ");
}

/** Texto de estudo (pergunta, alternativa, explicação). Segue o apoio "Leitura confortável". */
export function StudyText({
	children,
	style,
	...props
}: Omit<AppTextProps, "children"> & { children: string }) {
	const { comfortableReading } = useAtomValue(supportsAtom);
	return (
		<AppText
			style={comfortableReading ? [style, COMFORTABLE] : style}
			{...props}
		>
			{comfortableReading ? widenWords(children) : children}
		</AppText>
	);
}
