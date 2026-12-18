import { type Href, useRouter } from "expo-router";
import { useAtom } from "jotai";
import { Pressable, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import {
	Bell,
	Brain,
	CircleCheck,
	CircleHelp,
	GraduationCap,
	LogOut,
	RefreshCw,
	ShieldCheck,
	Trophy,
} from "@/components/atoms/icons";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import { BottomSheet, SheetButton } from "@/components/molecules/BottomSheet";
import { SegmentedFilter } from "@/components/molecules/SegmentedFilter";
import {
	LinkRow,
	SectionTitle,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { DataControlSheet } from "@/features/perfil/DataControlSheet";
import { INSTITUTIONAL_DOMAIN } from "@/features/perfil/perfil.model";
import { usePerfilViewModel } from "@/features/perfil/perfil.viewmodel";
import { type ThemePreference, themePreferenceAtom } from "@/state/theme";

const THEME_LABEL: Record<ThemePreference, string> = {
	light: "Claro",
	dark: "Escuro",
	system: "Do celular",
};
const THEME_OPTIONS = Object.keys(THEME_LABEL) as ThemePreference[];

export type PerfilScreenProps = {
	onBack?: () => void;
	onSignOut?: () => void;
};

export const PerfilScreen: React.FC<PerfilScreenProps> = ({
	onBack,
	onSignOut,
}) => {
	const router = useRouter();
	const {
		profile,
		isInstitutional,
		sheet,
		openSheet,
		closeSheet,
		busy,
		errorMessage,
		signOut,
		deleteAccount,
		syncStatus,
		lastSyncedAt,
		syncClassroom,
	} = usePerfilViewModel({ onSignOut });
	const [theme, setTheme] = useAtom(themePreferenceAtom);

	return (
		<Container className="bg-surface-primary">
			<View className="gap-6 p-5 pb-10">
				<BackHeader title="Você" onBack={onBack} guide="perfil" />

				{profile ? (
					<View className="flex-row items-center gap-3.5">
						<View className="h-14 w-14 items-center justify-center rounded-full bg-accent-primary">
							<AppText
								variant="heading"
								tone="onAccent"
								className="font-bold text-lg"
							>
								{profile.initials}
							</AppText>
						</View>
						<View className="flex-1 gap-0.5">
							<AppText
								variant="heading"
								tone="primary"
								className="font-semibold text-base"
							>
								{profile.name}
							</AppText>
							<AppText variant="body" tone="muted" className="text-sm">
								{profile.email}
							</AppText>
							{isInstitutional ? (
								<View
									testID="perfil-institutional-badge"
									className="flex-row items-center gap-1.5 pt-0.5"
								>
									<CircleCheck size={14} color="success" />
									<AppText variant="body" tone="success" className="text-sm">
										Conta institucional {INSTITUTIONAL_DOMAIN}
									</AppText>
								</View>
							) : null}
						</View>
					</View>
				) : null}

				<View className="gap-2.5">
					<SectionTitle>Configurações</SectionTitle>
					<SettingsCard>
						<LinkRow
							testID="perfil-meu-jeito"
							icon={<Brain size={20} color="accent" />}
							title="Meu jeito de aprender"
							onPress={() => router.push("/meu-jeito" as Href)}
						/>
						<LinkRow
							testID="perfil-avisos"
							icon={<Bell size={20} color="accent" />}
							title="Avisos no celular"
							onPress={() => router.push("/avisos-config" as Href)}
						/>
						<LinkRow
							testID="perfil-ranking"
							icon={<Trophy size={20} color="accent" />}
							title="Ranking"
							onPress={() => router.push("/ranking" as Href)}
						/>
						<LinkRow
							testID="perfil-ajuda"
							icon={<CircleHelp size={20} color="accent" />}
							title="Como usar o app"
							description="Dicas de cada tela."
							onPress={() => router.push("/ajuda" as Href)}
						/>
					</SettingsCard>
				</View>

				<View className="gap-2.5">
					<SectionTitle>Tema</SectionTitle>
					<SegmentedFilter
						options={THEME_OPTIONS.map((option) => THEME_LABEL[option])}
						value={THEME_LABEL[theme]}
						onChange={(label) => {
							const next = THEME_OPTIONS.find(
								(option) => THEME_LABEL[option] === label,
							);
							if (next) setTheme(next);
						}}
					/>
				</View>

				<View className="gap-2.5">
					<SectionTitle>Conta</SectionTitle>
					<SettingsCard>
						<LinkRow
							testID="perfil-sync-classroom-button"
							icon={<GraduationCap size={20} color="accent" />}
							title={
								syncStatus === "syncing"
									? "Sincronizando..."
									: "Sincronizar com o Classroom"
							}
							description={lastSyncedAt ?? undefined}
							right={<RefreshCw size={18} color="muted" />}
							onPress={() => syncClassroom()}
						/>
						<LinkRow
							testID="perfil-dados"
							icon={<ShieldCheck size={20} color="accent" />}
							title="Controle de dados"
							description="Ver, baixar ou apagar o que o app guarda."
							onPress={() => openSheet("data")}
						/>
					</SettingsCard>
				</View>

				<Pressable
					testID="perfil-sign-out-button"
					onPress={() => openSheet("signOut")}
					accessibilityRole="button"
					className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg-card border border-border-subtle px-4 active:opacity-80"
				>
					<LogOut size={18} color="foreground" />
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-[15px]"
					>
						Sair da conta
					</AppText>
				</Pressable>
			</View>

			<BottomSheet visible={sheet === "signOut"} onClose={closeSheet}>
				<AppText variant="heading" tone="primary" className="font-bold text-lg">
					Sair da conta?
				</AppText>
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					Suas notas e quizzes continuam salvos na sua conta. Neste celular,
					apagamos a sessão, os avisos e o que você marcou em “Meu jeito de
					aprender”.
				</AppText>
				<SheetButton
					testID="perfil-confirm-sign-out"
					label="Sair"
					tone="danger"
					onPress={signOut}
					disabled={busy}
					loading={busy}
				/>
				<SheetButton
					testID="perfil-cancel-sheet"
					label="Cancelar"
					tone="ghost"
					onPress={closeSheet}
					disabled={busy}
				/>
			</BottomSheet>

			{sheet === "data" ? (
				<DataControlSheet
					onClose={closeSheet}
					deletingAccount={busy}
					errorMessage={errorMessage}
					onDeleteAccount={deleteAccount}
				/>
			) : null}
		</Container>
	);
};
