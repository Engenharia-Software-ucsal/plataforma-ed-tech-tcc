import { useAtom, useAtomValue } from "jotai";
import { useState } from "react";
import { View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import {
	CheckRow,
	RadioRow,
	SectionTitle,
	SettingsCard,
	SwitchRow,
} from "@/components/molecules/SettingsList";
import {
	ANSWERS,
	CONDITION_TEXT,
	SUPPORT_TEXT,
} from "@/features/meu-jeito/meuJeito.model";
import { QuizLengthPicker } from "@/features/quiz/QuizLengthPicker";
import { canReadAloud } from "@/hooks/useReadAloud";
import { learningPreferencesAtom, supportsAtom } from "@/state/learning";
import {
	CONDITIONS,
	type Condition,
	overrideSupport,
	SUPPORTS,
	type Support,
	suggestedSupports,
} from "@/state/learning-profile";

// Sem voz no aparelho, o botão de ouvir não existiria: o ajuste também não aparece.
const AVAILABLE = SUPPORTS.filter((s) => s !== "readAloud" || canReadAloud);

function Hint({ children }: { children: string }) {
	return (
		<AppText variant="body" tone="secondary" className="text-[15px] leading-6">
			{children}
		</AppText>
	);
}

export function MeuJeitoScreen({ onBack }: { onBack?: () => void }) {
	const [preferences, setPreferences] = useAtom(learningPreferencesAtom);
	const supports = useAtomValue(supportsAtom);
	const { neurodivergent, conditions, overrides } = preferences;
	const suggested = suggestedSupports(conditions);
	const fromCondition = AVAILABLE.filter((s) => suggested[s]);
	const others = AVAILABLE.filter((s) => !suggested[s]);
	// Onze chaves de uma vez pesam: a lista abre a pedido, ou se já há algo ligado nela.
	const [showOthers, setShowOthers] = useState(() =>
		others.some((s) => supports[s]),
	);

	function answer(value: NonNullable<typeof neurodivergent>) {
		// Tocar de novo na opção marcada apaga a resposta.
		const next = neurodivergent === value ? null : value;
		setPreferences({
			neurodivergent: next,
			conditions: next === "sim" ? conditions : [],
		});
	}

	function toggleCondition(condition: Condition) {
		setPreferences({
			conditions: conditions.includes(condition)
				? conditions.filter((c) => c !== condition)
				: [...conditions, condition],
		});
	}

	const renderSupport = (support: Support) => (
		<SwitchRow
			key={support}
			testID={`apoio-${support}`}
			title={SUPPORT_TEXT[support].title}
			description={SUPPORT_TEXT[support].description}
			value={supports[support]}
			onChange={(value) =>
				setPreferences({
					overrides: overrideSupport(conditions, overrides, support, value),
				})
			}
		/>
	);

	return (
		<Container className="bg-surface-primary">
			<View className="gap-6 p-5 pb-10">
				<BackHeader title="Meu jeito de aprender" onBack={onBack} />

				<View className="gap-2.5">
					<SectionTitle>Você é uma pessoa neurodivergente?</SectionTitle>
					<Hint>
						Por exemplo: TDAH, autismo ou dislexia. Responder é opcional. A
						resposta fica só neste celular: professores e colegas não veem.
					</Hint>
					<SettingsCard>
						{ANSWERS.map(({ value, label }) => (
							<RadioRow
								key={value}
								testID={`neurodivergente-${value}`}
								title={label}
								selected={neurodivergent === value}
								onPress={() => answer(value)}
							/>
						))}
					</SettingsCard>
					{neurodivergent === "nao" ||
					neurodivergent === "prefiro-nao-dizer" ? (
						<Hint>
							O app funciona no modo padrão. Se algum apoio abaixo ajudar, pode
							ligar.
						</Hint>
					) : null}
				</View>

				{neurodivergent === "sim" ? (
					<View className="gap-2.5">
						<SectionTitle>O que combina com você?</SectionTitle>
						<Hint>
							Pode marcar mais de uma. O app e o quiz se ajustam na hora. Não
							precisa de laudo.
						</Hint>
						<SettingsCard>
							{CONDITIONS.map((condition) => (
								<CheckRow
									key={condition}
									testID={`condicao-${condition}`}
									title={CONDITION_TEXT[condition].title}
									description={CONDITION_TEXT[condition].description}
									checked={conditions.includes(condition)}
									onPress={() => toggleCondition(condition)}
								/>
							))}
						</SettingsCard>
					</View>
				) : null}

				{fromCondition.length > 0 ? (
					<View className="gap-2.5">
						<SectionTitle>O que mudou para você</SectionTitle>
						<Hint>
							É um ponto de partida. Cada pessoa é de um jeito: desligue o que
							não ajudar.
						</Hint>
						<SettingsCard>{fromCondition.map(renderSupport)}</SettingsCard>
					</View>
				) : null}

				<View className="gap-2.5">
					<SectionTitle>
						{fromCondition.length > 0 ? "Outros apoios" : "O que ajuda você?"}
					</SectionTitle>
					{fromCondition.length > 0 ? null : (
						<Hint>Ligue o que fizer sentido. Dá para mudar quando quiser.</Hint>
					)}
					{showOthers ? (
						<SettingsCard>{others.map(renderSupport)}</SettingsCard>
					) : (
						<AppButton
							testID="ver-apoios"
							variant="outline"
							label={`Ver ${others.length} apoios`}
							onPress={() => setShowOthers(true)}
						/>
					)}
				</View>

				<QuizLengthPicker />

				{Object.keys(overrides).length > 0 ? (
					<AppButton
						testID="voltar-ao-sugerido"
						variant="outline"
						label={
							conditions.length > 0
								? "Voltar ao que o app sugeriu"
								: "Voltar ao modo padrão"
						}
						onPress={() => setPreferences({ overrides: {} })}
					/>
				) : null}
			</View>
		</Container>
	);
}
