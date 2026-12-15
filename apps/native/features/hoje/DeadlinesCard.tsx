import { useAtomValue } from "jotai";
import { View } from "react-native";
import { ClipboardList } from "@/components/atoms/icons";
import {
	LinkRow,
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { dueLabel, nextDeadlines } from "@/features/hoje/deadlines";
import { openExternalLink } from "@/lib/external-link";
import { classSessionsAtom, deadlinesAtom } from "@/state/classroom";

/** Some quando não há entrega próxima, para Hoje não ganhar um bloco vazio. */
export function DeadlinesCard() {
	const deadlines = useAtomValue(deadlinesAtom);
	const sessions = useAtomValue(classSessionsAtom);
	const now = new Date();
	const next = nextDeadlines(deadlines, now);
	if (next.length === 0) return null;

	return (
		<View className="gap-2.5">
			<SectionTitle>Entregas desta semana</SectionTitle>
			<SettingsCard>
				{next.map((deadline) => (
					<LinkRow
						key={deadline.id}
						testID={`entrega-${deadline.id}`}
						icon={<ClipboardList size={20} color="accent" />}
						title={deadline.title}
						description={[
							sessions.find(({ id }) => id === deadline.classSessionId)
								?.subject,
							`até ${dueLabel(new Date(deadline.dueAt), now)}`,
						]
							.filter(Boolean)
							.join(" · ")}
						onPress={() => openExternalLink(deadline.url)}
					/>
				))}
			</SettingsCard>
		</View>
	);
}
