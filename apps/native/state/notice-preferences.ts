import { DEFAULT_NOTICE_PREFERENCES } from "@/features/avisos-config/plan";
import { storedAtom } from "@/lib/stored-atom";

export const noticePreferencesAtom = storedAtom(
	"notice_preferences",
	DEFAULT_NOTICE_PREFERENCES,
);
