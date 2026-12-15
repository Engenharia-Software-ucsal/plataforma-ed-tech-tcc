import { storedAtom } from "@/lib/stored-atom";

/** Ver o ranking é escolha do aparelho e começa desligado. Aparecer nele é outra escolha. */
export const rankingViewAtom = storedAtom("ranking_view", { visible: false });
