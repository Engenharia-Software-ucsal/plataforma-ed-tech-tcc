import { storedAtom } from "@/lib/stored-atom";

export type GuidesState = {
	/** Telas cujas dicas o aluno já fechou. */
	seen: string[];
	/** Pediu para as dicas não abrirem mais sozinhas. */
	muted: boolean;
};

export const guidesAtom = storedAtom<GuidesState>("screen_guides", {
	seen: [],
	muted: false,
});
