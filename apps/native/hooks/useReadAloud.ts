import { requireOptionalNativeModule } from "expo";
import { useCallback, useEffect, useRef, useState } from "react";

type Speech = typeof import("expo-speech");

// O pacote derrubaria um app instalado antes de ele existir; por isso só carrega se houver.
const speech: Speech | null = requireOptionalNativeModule("ExpoSpeech")
	? require("expo-speech")
	: null;

export const canReadAloud = speech !== null;

/** Corta no fim das frases: o Android recusa textos acima de um limite. */
export function splitForSpeech(text: string, limit: number): string[] {
	const parts: string[] = [];
	let current = "";
	for (const sentence of text.match(/[^.!?\n]+[.!?\n]*/g) ?? []) {
		for (let at = 0; at < sentence.length; at += limit) {
			const piece = sentence.slice(at, at + limit);
			if (current.length + piece.length > limit) {
				parts.push(current);
				current = "";
			}
			current += piece;
		}
	}
	if (current.trim()) parts.push(current);
	return parts;
}

/** Leitura em voz alta pela voz do próprio celular. Para ao trocar de texto ou de tela. */
export function useReadAloud(text: string) {
	const [speaking, setSpeaking] = useState(false);
	const [failed, setFailed] = useState(false);
	/** Cada leitura tem um número, para um aviso atrasado da anterior não mexer na atual. */
	const run = useRef(0);

	const stop = useCallback(() => {
		run.current += 1;
		setSpeaking(false);
		void speech?.stop().catch(() => {});
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: trocar o texto encerra a leitura anterior
	useEffect(() => {
		setFailed(false);
		return stop;
	}, [text, stop]);

	const toggle = useCallback(() => {
		if (!speech) return;
		if (speaking) {
			stop();
			return;
		}
		run.current += 1;
		const current = run.current;
		const end = (error: boolean) => {
			if (run.current !== current) return;
			setSpeaking(false);
			setFailed(error);
		};
		setFailed(false);
		setSpeaking(true);
		// Se outro botão estava lendo, ele para: duas leituras não entram na mesma fila.
		void speech.stop().catch(() => {});
		const parts = splitForSpeech(
			text,
			Math.min(speech.maxSpeechInputLength, 3000),
		);
		parts.forEach((part, index) => {
			speech?.speak(part, {
				language: "pt-BR",
				onDone: index === parts.length - 1 ? () => end(false) : undefined,
				onStopped: () => end(false),
				onError: () => end(true),
			});
		});
	}, [speaking, stop, text]);

	return { available: canReadAloud, speaking, failed, toggle };
}
