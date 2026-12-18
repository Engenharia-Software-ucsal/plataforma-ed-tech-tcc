import { extractText } from "unpdf";
import type { TextExtractor } from "./ports.js";

const EXTRACT_TIMEOUT_MS = 30_000;
const MAX_EXTRACTED_CHARS = 500_000;

export function createPdfTextExtractor(): TextExtractor {
	return {
		async extract(buffer) {
			let timer: ReturnType<typeof setTimeout> | undefined;
			const timeoutPromise = new Promise<never>((_, reject) => {
				timer = setTimeout(
					() => reject(new Error("Tempo limite excedido ao ler o PDF.")),
					EXTRACT_TIMEOUT_MS,
				);
			});

			try {
				const { text } = await Promise.race([
					extractText(buffer, { mergePages: true }),
					timeoutPromise,
				]);
				return text.length > MAX_EXTRACTED_CHARS
					? text.slice(0, MAX_EXTRACTED_CHARS)
					: text;
			} finally {
				if (timer) clearTimeout(timer);
			}
		},
	};
}
