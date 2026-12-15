import {
	AtkinsonHyperlegible_400Regular,
	AtkinsonHyperlegible_700Bold,
} from "@expo-google-fonts/atkinson-hyperlegible";
import {
	GeistMono_400Regular,
	GeistMono_700Bold,
} from "@expo-google-fonts/geist-mono";
import {
	Lexend_400Regular,
	Lexend_600SemiBold,
	Lexend_700Bold,
} from "@expo-google-fonts/lexend";
import { useFonts } from "expo-font";

export function useAppFontsLoaded(): boolean {
	const [loaded] = useFonts({
		Lexend: Lexend_400Regular,
		Lexend_600SemiBold,
		Lexend_700Bold,
		AtkinsonHyperlegible: AtkinsonHyperlegible_400Regular,
		AtkinsonHyperlegible_700Bold,
		GeistMono: GeistMono_400Regular,
		GeistMono_700Bold,
	});
	return loaded;
}
