import { useAtom } from "jotai";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import { SegmentedFilter } from "@/components/molecules/SegmentedFilter";
import {
	SectionTitle,
	SettingsCard,
	SwitchRow,
} from "@/components/molecules/SettingsList";
import { StateCard } from "@/components/molecules/StateCard";
import {
	CLASS_LEAD_MINUTES,
	REVIEW_HOURS,
} from "@/features/avisos-config/plan";
import {
	getNoticePermission,
	type PermissionResult,
	requestNoticePermission,
} from "@/features/avisos-config/scheduler";
import { noticePreferencesAtom } from "@/state/notice-preferences";

function startOfTomorrow(): number {
	const now = new Date();
	return new Date(
		now.getFullYear(),
		now.getMonth(),
		now.getDate() + 1,
	).getTime();
}

export function AvisosConfigScreen({ onBack }: { onBack?: () => void }) {
	const [preferences, setPreferences] = useAtom(noticePreferencesAtom);
	const [permission, setPermission] = useState<PermissionResult>("granted");
	const { enabled, classes, review, deadlines, reviewHour, pausedUntil } =
		preferences;
	const paused = pausedUntil > Date.now();

	useEffect(() => {
		// O aluno pode ter bloqueado os avisos nos ajustes do celular depois de ligar aqui.
		if (!enabled) return;
		let active = true;
		getNoticePermission().then((result) => {
			if (active) setPermission(result);
		});
		return () => {
			active = false;
		};
	}, [enabled]);

	async function toggle(next: boolean) {
		if (!next) {
			setPreferences({ enabled: false, pausedUntil: 0 });
			setPermission("granted");
			return;
		}
		const result = await requestNoticePermission();
		setPermission(result);
		if (result === "granted") setPreferences({ enabled: true });
	}

	return (
		<Container className="bg-surface-primary">
			<View className="gap-6 p-5 pb-10">
				<BackHeader title="Avisos no celular" onBack={onBack} />

				<View className="gap-2.5">
					<SettingsCard>
						<SwitchRow
							testID="avisos-ligados"
							title="Receber avisos"
							description="Com o app aberto, nada aparece por cima da tela."
							value={enabled}
							onChange={toggle}
						/>
					</SettingsCard>
					{permission === "denied" ? (
						<StateCard
							title="Os avisos estão bloqueados"
							message="O celular não deixa este app avisar. Libere nos ajustes do aparelho e volte aqui."
							actionLabel="Abrir ajustes do celular"
							onAction={() => Linking.openSettings()}
						/>
					) : null}
					{permission === "unavailable" ? (
						<StateCard
							title="Precisa da versão nova do app"
							message="A versão instalada neste celular ainda não sabe enviar avisos."
						/>
					) : null}
				</View>

				{enabled ? (
					<>
						<View className="gap-2.5">
							<SectionTitle>O que avisar</SectionTitle>
							<SettingsCard>
								<SwitchRow
									testID="avisos-aulas"
									title="Aula chegando"
									description={`${CLASS_LEAD_MINUTES} minutos antes, com a sala. Só para aulas com os dias da semana preenchidos.`}
									value={classes}
									onChange={(value) => setPreferences({ classes: value })}
								/>
								<SwitchRow
									testID="avisos-entregas"
									title="Entrega de atividade"
									description="Um aviso na véspera do prazo, para o que você ainda não entregou."
									value={deadlines}
									onChange={(value) => setPreferences({ deadlines: value })}
								/>
								<SwitchRow
									testID="avisos-revisao"
									title="Hora de revisar"
									description="Um aviso só, quando houver algo para rever. Se você não abrir o app, ele não insiste."
									value={review}
									onChange={(value) => setPreferences({ review: value })}
								/>
							</SettingsCard>
						</View>
						{review || deadlines ? (
							<View className="gap-2.5">
								<SectionTitle>Melhor hora para esses avisos</SectionTitle>
								<SegmentedFilter
									options={REVIEW_HOURS.map((hour) => `${hour}h`)}
									value={`${reviewHour}h`}
									onChange={(label) =>
										setPreferences({ reviewHour: Number.parseInt(label, 10) })
									}
								/>
							</View>
						) : null}
						<View className="gap-2.5">
							<AppText
								variant="body"
								tone="secondary"
								className="text-[15px] leading-6"
							>
								{paused
									? "Pausado. Os avisos voltam amanhã."
									: "Precisa de sossego hoje?"}
							</AppText>
							<AppButton
								testID="avisos-pausar"
								variant="outline"
								label={paused ? "Voltar a avisar agora" : "Pausar até amanhã"}
								onPress={() =>
									setPreferences({
										pausedUntil: paused ? 0 : startOfTomorrow(),
									})
								}
							/>
						</View>
					</>
				) : null}
			</View>
		</Container>
	);
}
