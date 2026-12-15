import { useAtomValue, useSetAtom } from "jotai";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { RefreshCw } from "@/components/atoms/icons";
import {
	classSessionsAtom,
	lastSyncedAtAtom,
	type SyncFailure,
	syncClassroomAtomAction,
	syncFailureAtom,
	syncStatusAtom,
} from "@/state/classroom";

const FAILURE: Record<SyncFailure, string> = {
	offline: "Não foi possível atualizar. Verifique a conexão e tente de novo.",
	session: "Sua sessão terminou. Saia da conta e entre de novo.",
	server:
		"O Classroom não pôde ser lido agora. Sua conexão está boa; tente de novo em alguns minutos.",
};

/** Quando os dados do Classroom chegaram e o botão para buscar de novo. */
export function SyncRow() {
	const status = useAtomValue(syncStatusAtom);
	const failure = useAtomValue(syncFailureAtom);
	const hasSaved = useAtomValue(classSessionsAtom).length > 0;
	const lastSyncedAt = useAtomValue(lastSyncedAtAtom);
	const sync = useSetAtom(syncClassroomAtomAction);
	const syncing = status === "syncing";

	return (
		<View className="gap-1">
			<View className="flex-row items-center justify-between gap-3">
				<AppText variant="body" tone="muted" className="flex-1 text-sm">
					{lastSyncedAt ?? "Direto do seu Classroom"}
				</AppText>
				<Pressable
					testID="sync-classroom-button"
					onPress={() => sync()}
					disabled={syncing}
					accessibilityRole="button"
					className="min-h-11 flex-row items-center gap-2 rounded-sm-card px-2 active:opacity-70"
				>
					<RefreshCw size={16} color="accent" />
					<AppText
						variant="body"
						tone="accent"
						className="font-semibold text-sm"
					>
						{syncing ? "Atualizando..." : "Atualizar"}
					</AppText>
				</Pressable>
			</View>
			{status === "error" && (
				<AppText
					accessibilityLiveRegion="polite"
					variant="body"
					tone="danger"
					className="text-sm"
				>
					{FAILURE[failure]}
					{hasSaved ? " Você está vendo o que já foi salvo." : ""}
				</AppText>
			)}
		</View>
	);
}
