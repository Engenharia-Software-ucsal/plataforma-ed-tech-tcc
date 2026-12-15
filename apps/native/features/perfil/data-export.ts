import { requireOptionalNativeModule } from "expo";

const FILE_NAME = "meus-dados.json";

/** Como em avisos: um build antigo não tem estas bibliotecas, e importá-las o derrubaria. */
async function loadFile() {
	if (!requireOptionalNativeModule("FileSystem")) return null;
	const { File, Paths } = await import("expo-file-system");
	return new File(Paths.cache, FILE_NAME);
}

/** Gera o arquivo e abre o menu do celular para salvar ou enviar. */
export async function shareExport(
	data: Record<string, unknown>,
): Promise<"shared" | "unavailable"> {
	const file = await loadFile();
	if (!file || !requireOptionalNativeModule("ExpoSharing")) {
		return "unavailable";
	}
	const Sharing = await import("expo-sharing");
	if (!(await Sharing.isAvailableAsync())) return "unavailable";
	file.create({ overwrite: true });
	file.write(JSON.stringify(data, null, 2));
	await Sharing.shareAsync(file.uri, {
		mimeType: "application/json",
		dialogTitle: "Salvar meus dados",
	});
	return "shared";
}

/**
 * Apaga a cópia que ficou no app. Não é feito logo após compartilhar porque o aplicativo
 * escolhido ainda pode estar lendo o arquivo.
 */
export async function removeExportFile(): Promise<void> {
	try {
		const file = await loadFile();
		if (file?.exists) file.delete();
	} catch {
		// Fica na pasta de cache, que o celular limpa.
	}
}
