import { useState } from "react";
import { TextInput, View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { DictationButton } from "@/components/molecules/DictationButton";
import { appendSpoken } from "@/hooks/useDictation";
import { type ExplanationReview, trpc } from "@/utils/trpc";

/** Os mesmos limites do servidor. */
const MIN_LENGTH = 15;
const MAX_LENGTH = 1000;

const RESULT_TITLE: Record<ExplanationReview["result"], string> = {
	completa: "A ideia principal está aí",
	parcial: "Está no caminho",
	rever: "Vale comparar com o porquê",
};

/**
 * O aluno explica com o porquê escondido, e só depois compara. A IA aponta o que faltou e
 * nunca entrega um texto pronto: escrever é justamente a parte que ajuda a aprender.
 */
export function ExplainBox({
	quizId,
	questionId,
	onDone,
	onCancel,
}: {
	quizId: string;
	questionId: string;
	/** Chamado quando já dá para mostrar o porquê de novo. */
	onDone: () => void;
	onCancel: () => void;
}) {
	const [text, setText] = useState("");
	const [busy, setBusy] = useState(false);
	const [review, setReview] = useState<ExplanationReview | "failed" | null>(
		null,
	);
	const ready = text.trim().length >= MIN_LENGTH;

	async function compare() {
		if (!ready || busy) return;
		setBusy(true);
		try {
			setReview(
				await trpc.quiz.reviewExplanation.mutate({
					quizId,
					questionId,
					text: text.trim(),
				}),
			);
		} catch {
			setReview("failed");
		} finally {
			setBusy(false);
			onDone();
		}
	}

	if (review) {
		return (
			<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
				<AppText
					variant="body"
					tone="primary"
					className="font-bold text-[15px]"
				>
					Sua explicação
				</AppText>
				<AppText
					variant="body"
					tone="secondary"
					className="text-[15px] leading-6"
				>
					{text.trim()}
				</AppText>
				<View
					accessibilityLiveRegion="polite"
					className="gap-1 border-border-subtle border-t pt-3"
				>
					<AppText
						variant="body"
						tone="primary"
						className="font-bold text-[15px]"
					>
						{review === "failed"
							? "Compare você mesmo"
							: RESULT_TITLE[review.result]}
					</AppText>
					{(review === "failed"
						? [
								"A comparação automática não está disponível agora. Leia o porquê abaixo: o que ele diz que você não disse?",
							]
						: [
								review.covered,
								review.missing && `Para completar: ${review.missing}`,
							]
					)
						.filter(Boolean)
						.map((line) => (
							<AppText
								key={line}
								variant="body"
								tone="secondary"
								className="text-[15px] leading-6"
							>
								{line}
							</AppText>
						))}
					{review === "failed" ? null : (
						<AppText variant="body" tone="muted" className="text-sm">
							Comparação feita por IA. Ela pode errar; o material vale mais.
						</AppText>
					)}
				</View>
			</View>
		);
	}

	return (
		<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
			<AppText variant="body" tone="primary" className="font-bold text-[15px]">
				Por que essa é a resposta?
			</AppText>
			<AppText
				variant="body"
				tone="secondary"
				className="text-[15px] leading-6"
			>
				Uma ou duas frases, do seu jeito. Erro de escrita não conta.
			</AppText>
			<TextInput
				testID="explicacao-texto"
				accessibilityLabel="Sua explicação"
				value={text}
				onChangeText={setText}
				multiline
				maxLength={MAX_LENGTH}
				editable={!busy}
				textAlignVertical="top"
				placeholder="Porque…"
				placeholderTextColorClassName="accent-foreground-muted"
				className="min-h-28 rounded-lg-card border border-border-subtle bg-surface-primary p-3 text-[15px] text-foreground-primary"
			/>
			<DictationButton
				disabled={busy}
				onText={(spoken) =>
					setText((current) =>
						appendSpoken(current, spoken).slice(0, MAX_LENGTH),
					)
				}
			/>
			<AppButton
				testID="explicacao-comparar"
				label={busy ? "Comparando…" : "Comparar com o material"}
				onPress={compare}
				disabled={!ready || busy}
			/>
			<AppButton
				testID="explicacao-cancelar"
				variant="outline"
				label="Deixar para lá"
				onPress={onCancel}
				disabled={busy}
			/>
			<AppText variant="body" tone="muted" className="text-sm leading-5">
				Seu texto vai para a IA do Google só para comparar. O app não o guarda.
			</AppText>
		</View>
	);
}
