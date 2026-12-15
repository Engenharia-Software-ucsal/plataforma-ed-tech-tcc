import { atom, useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { storedAtom } from "@/lib/stored-atom";
import {
	activeSupports,
	type Condition,
	type Supports,
} from "@/state/learning-profile";

export type LearningPreferences = {
	/** Opcional. Nulo = não respondeu. */
	neurodivergent: "sim" | "nao" | "prefiro-nao-dizer" | null;
	/** Só existe com "sim". Vazio = o app funciona no modo padrão. */
	conditions: Condition[];
	/** Apoios que o aluno ligou ou desligou à mão. Valem mais que a sugestão. */
	overrides: Partial<Supports>;
	/** Tocou em "Agora não" no convite de Hoje. */
	inviteDismissed: boolean;
};

/**
 * Pode indicar condição de saúde, que é dado sensível (LGPD): fica só neste aparelho,
 * nunca vai para o servidor e é apagado ao sair da conta.
 */
export const learningPreferencesAtom = storedAtom<LearningPreferences>(
	"learning_preferences",
	{
		neurodivergent: null,
		conditions: [],
		overrides: {},
		inviteDismissed: false,
	},
);

/** Os apoios que valem agora. É isto que as telas consultam, nunca a condição. */
export const supportsAtom = atom((get): Supports => {
	const { conditions, overrides } = get(learningPreferencesAtom);
	return activeSupports(conditions, overrides);
});

/** Vale se o aluno pediu no app ou no próprio celular. Nulo enquanto consulta o celular. */
export function useReduceMotion(): boolean | null {
	const { reduceMotion } = useAtomValue(supportsAtom);
	const [system, setSystem] = useState<boolean | null>(null);

	useEffect(() => {
		let active = true;
		AccessibilityInfo.isReduceMotionEnabled()
			.catch(() => true)
			.then((enabled) => {
				if (active) setSystem(enabled);
			});
		return () => {
			active = false;
		};
	}, []);

	return reduceMotion || system;
}
