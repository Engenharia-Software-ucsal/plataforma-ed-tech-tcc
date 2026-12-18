import { Linking } from "react-native";

const ALLOWED = ["https:", "http:", "mailto:"];

/**
 * Abre um link que veio do Classroom ou do texto de uma nota. Só aceita site e e-mail: outros
 * esquemas (`intent:`, `file:`, `javascript:`) poderiam acionar outros apps sem o aluno saber.
 */
export async function openExternalLink(url: string): Promise<boolean> {
	try {
		if (!ALLOWED.includes(new URL(url).protocol)) return false;
		await Linking.openURL(url);
		return true;
	} catch {
		return false;
	}
}
