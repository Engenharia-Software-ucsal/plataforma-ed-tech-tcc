import { type ReactNode, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { IconBadge } from "@/components/atoms/IconBadge";
import {
	BookOpen,
	Brain,
	FileText,
	HeartHandshake,
} from "@/components/atoms/icons";
import { Logo } from "@/components/atoms/Logo";
import {
	CheckRow,
	LinkRow,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { ConsentTerms } from "@/features/login/ConsentTerms";
import { useLoginViewModel } from "@/features/login/login.viewmodel";

function Fact({
	icon,
	title,
	text,
}: {
	icon: ReactNode;
	title: string;
	text: string;
}) {
	return (
		<View className="flex-row items-start gap-3.5">
			<IconBadge icon={icon} tone="accent" className="h-10 w-10" />
			<View className="flex-1">
				<AppText variant="body" className="font-bold text-base">
					{title}
				</AppText>
				<AppText variant="body" tone="secondary" className="text-sm">
					{text}
				</AppText>
			</View>
		</View>
	);
}

export function LoginScreen() {
	const { status, error, signInWithGoogle } = useLoginViewModel();
	const insets = useSafeAreaInsets();
	const [accepted, setAccepted] = useState(false);
	const [showTerms, setShowTerms] = useState(false);
	const authenticating = status === "authenticating";

	return (
		<View className="flex-1 bg-surface-primary">
			<ScrollView
				contentContainerStyle={{
					flexGrow: 1,
					paddingTop: insets.top + 20,
					paddingBottom: insets.bottom + 16,
					paddingHorizontal: 20,
					gap: 24,
				}}
			>
				<View className="flex-row items-center gap-3">
					<Logo size={48} />
					<AppText variant="heading" className="flex-1 font-bold text-lg">
						Plataforma EdTech
					</AppText>
				</View>

				<AppText
					variant="heading"
					className="font-bold text-[30px] leading-[38px]"
					accessibilityRole="header"
				>
					Estude com o que já está na sua aula
				</AppText>

				<View className="gap-4">
					<Fact
						icon={<Brain size={20} color="accent" />}
						title="Você pensa, a IA apoia"
						text="Ela pergunta e comenta, mas não responde por você. Assim evita o cognitive offloading: deixar a IA pensar no seu lugar."
					/>
					<Fact
						icon={<HeartHandshake size={20} color="accent" />}
						title="Apoio para pessoas com deficiência"
						text="Texto em voz alta, botões maiores e ajustes para TDAH, autismo, dislexia e outras condições."
					/>
					<Fact
						icon={<BookOpen size={20} color="accent" />}
						title="Só lê o seu Classroom"
						text="Os quizzes saem dos documentos da aula. Nada é alterado, e você apaga seus dados quando quiser."
					/>
				</View>

				<View className="mt-auto gap-3">
					<SettingsCard>
						<CheckRow
							testID="terms-checkbox"
							title="Li e aceito o termo de consentimento"
							checked={accepted}
							onPress={() => setAccepted((prev) => !prev)}
						/>
						<LinkRow
							testID="read-terms-button"
							title="Ler o termo"
							icon={<FileText size={20} color="accent" />}
							onPress={() => setShowTerms(true)}
						/>
					</SettingsCard>

					{error ? (
						<AppText
							variant="body"
							tone="danger"
							className="text-center text-sm"
							accessibilityRole="alert"
						>
							{error}
						</AppText>
					) : null}

					<AppButton
						testID="google-button"
						label={authenticating ? "Entrando…" : "Entrar com Google"}
						onPress={signInWithGoogle}
						disabled={!accepted || authenticating}
						accessibilityRole="button"
						accessibilityState={{
							disabled: !accepted || authenticating,
							busy: authenticating,
						}}
					/>

					{/* Com o botão apagado, diz o que falta. */}
					<AppText
						variant="body"
						tone="secondary"
						className="text-center text-sm"
					>
						{accepted
							? "Use seu e-mail @ucsal.edu.br"
							: "Para entrar, aceite o termo acima."}
					</AppText>
				</View>
			</ScrollView>

			<ConsentTerms
				visible={showTerms}
				onAccept={() => {
					setAccepted(true);
					setShowTerms(false);
				}}
				onClose={() => setShowTerms(false)}
			/>
		</View>
	);
}
