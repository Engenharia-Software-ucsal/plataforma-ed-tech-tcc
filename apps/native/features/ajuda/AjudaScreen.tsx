import { useAtom } from "jotai";
import { useState } from "react";
import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	LinkRow,
	SettingsCard,
	SwitchRow,
} from "@/components/molecules/SettingsList";
import { GuideSheet } from "@/features/ajuda/GuideSheet";
import { GUIDE_IDS, GUIDES, type GuideId } from "@/features/ajuda/guides";
import { guidesAtom } from "@/state/guides";

/** Todas as dicas em um lugar só, para rever quando quiser. */
export function AjudaScreen({ onBack }: { onBack?: () => void }) {
	const [{ muted }, setGuides] = useAtom(guidesAtom);
	const [open, setOpen] = useState<GuideId | null>(null);

	return (
		<Container className="bg-surface-primary">
			<View className="gap-5 p-5">
				<BackHeader title="Como usar o app" onBack={onBack} />
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					Escolha uma tela. O “?” no topo de cada uma abre estas mesmas dicas.
				</AppText>
				<SettingsCard>
					{GUIDE_IDS.map((id) => (
						<LinkRow
							key={id}
							testID={`guia-${id}`}
							title={GUIDES[id].screen}
							description={GUIDES[id].purpose}
							onPress={() => setOpen(id)}
						/>
					))}
				</SettingsCard>
				<SettingsCard>
					<SwitchRow
						testID="dicas-automaticas"
						title="Abrir dicas no primeiro acesso"
						description="Uma vez por tela, quando você entra nela."
						value={!muted}
						onChange={(on) => setGuides({ muted: !on })}
					/>
				</SettingsCard>
			</View>
			{open ? <GuideSheet guide={open} onClose={() => setOpen(null)} /> : null}
		</Container>
	);
}
