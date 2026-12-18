import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
import { useCallback, useEffect, useRef, useState } from "react";

// Só o tipo é importado: o pacote derrubaria um app instalado antes de ele existir.
const recognizer = requireOptionalNativeModule<
	typeof ExpoSpeechRecognitionModule
>("ExpoSpeechRecognition");

function isAvailable(): boolean {
	try {
		return recognizer?.isRecognitionAvailable() ?? false;
	} catch {
		return false;
	}
}

const ERROR_TEXT: Record<string, string> = {
	"not-allowed": "Libere o microfone para este app nos ajustes do celular.",
	network: "Sem conexão para reconhecer a fala. Dá para escrever.",
	"language-not-supported":
		"O celular não tem o reconhecimento de voz em português instalado.",
};

/** Ditado pelo reconhecimento de voz do celular. O app recebe só o texto, nunca o áudio. */
export function useDictation(onText: (text: string) => void) {
	const [listening, setListening] = useState(false);
	/** O que está sendo ouvido e ainda pode mudar. */
	const [partial, setPartial] = useState("");
	const [error, setError] = useState<string | null>(null);
	const onTextRef = useRef(onText);
	onTextRef.current = onText;

	useEffect(() => {
		if (!listening || !recognizer) return;
		const subscriptions = [
			recognizer.addListener("result", ({ isFinal, results }) => {
				const text = results[0]?.transcript.trim() ?? "";
				setPartial(isFinal ? "" : text);
				if (isFinal && text) onTextRef.current(text);
			}),
			recognizer.addListener("error", ({ error: code }) => {
				setListening(false);
				// Silêncio e cancelamento não são problema do aluno.
				if (code === "no-speech" || code === "aborted") return;
				setError(ERROR_TEXT[code] ?? "Não deu para ouvir. Tente de novo.");
			}),
			recognizer.addListener("end", () => setListening(false)),
		];
		recognizer.start({
			lang: "pt-BR",
			interimResults: true,
			continuous: true,
			addsPunctuation: true,
		});
		return () => {
			for (const subscription of subscriptions) subscription.remove();
			setPartial("");
			recognizer.abort();
		};
	}, [listening]);

	const toggle = useCallback(async () => {
		if (!recognizer) return;
		if (listening) {
			// O último trecho ainda chega em "result"; "end" encerra.
			recognizer.stop();
			return;
		}
		setError(null);
		try {
			const { granted } = await recognizer.requestPermissionsAsync();
			if (granted) setListening(true);
			else setError(ERROR_TEXT["not-allowed"]);
		} catch {
			setError("Não deu para ouvir. Tente de novo.");
		}
	}, [listening]);

	return { available: isAvailable(), listening, partial, error, toggle };
}

/** Junta o trecho falado ao que já estava escrito. */
export function appendSpoken(current: string, spoken: string): string {
	if (!current || /\s$/.test(current)) return current + spoken;
	return `${current} ${spoken}`;
}
