import { useAtom } from "jotai";
import { useState } from "react";
import { Pressable } from "react-native";
import { CircleHelp } from "@/components/atoms/icons";
import { GuideSheet } from "@/features/ajuda/GuideSheet";
import { GUIDES, type GuideId } from "@/features/ajuda/guides";
import { guidesAtom } from "@/state/guides";

/**
 * O "?" do topo de cada tela. No primeiro acesso as dicas abrem sozinhas e só contam como
 * vistas quando o aluno fecha.
 */
export function GuideButton({ guide }: { guide: GuideId }) {
	const [{ seen, muted }, setGuides] = useAtom(guidesAtom);
	const [asked, setAsked] = useState(false);
	const firstAccess =
		GUIDES[guide].firstAccess && !muted && !seen.includes(guide);

	function close() {
		setAsked(false);
		if (!seen.includes(guide)) setGuides({ seen: [...seen, guide] });
	}

	return (
		<>
			<Pressable
				testID="abrir-dicas"
				onPress={() => setAsked(true)}
				accessibilityRole="button"
				accessibilityLabel="Como usar esta tela"
				className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
			>
				<CircleHelp size={22} color="foreground" />
			</Pressable>
			{asked || firstAccess ? (
				<GuideSheet
					guide={guide}
					onClose={close}
					onMute={
						firstAccess && !asked ? () => setGuides({ muted: true }) : undefined
					}
				/>
			) : null}
		</>
	);
}
