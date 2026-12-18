import { atom } from "jotai";
import type { ReviewOverview } from "@/features/revisar/revisar.model";
import { supportsAtom } from "@/state/learning";
import { trpc } from "@/utils/trpc";

export type EnergyLevel = "Baixa" | "Média" | "Alta";

const chosenEnergyAtom = atom<EnergyLevel | null>(null);

/**
 * Energia de hoje. Fica só na memória do aparelho: não é salva nem enviada.
 * Sem escolha, começa em Média, ou em Baixa para quem prefere uma coisa por vez.
 */
export const energyAtom = atom(
	(get): EnergyLevel =>
		get(chosenEnergyAtom) ?? (get(supportsAtom).oneAtATime ? "Baixa" : "Média"),
	(_get, set, energy: EnergyLevel | null) => set(chosenEnergyAtom, energy),
);

export const reviewOverviewAtom = atom<ReviewOverview | null>(null);
export const reviewStatusAtom = atom<"idle" | "loading" | "ready" | "error">(
	"idle",
);

export const loadReviewAtomAction = atom(null, async (_get, set) => {
	set(reviewStatusAtom, "loading");
	try {
		set(reviewOverviewAtom, await trpc.review.overview.query());
		set(reviewStatusAtom, "ready");
	} catch {
		set(reviewStatusAtom, "error");
	}
});
