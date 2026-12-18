import { useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import {
	CheckSquare,
	ChevronLeft,
	Download,
	Eye,
	RotateCcw,
	Square,
	Trash2,
	X,
} from "@/components/atoms/icons";
import { BottomSheet, SheetButton } from "@/components/molecules/BottomSheet";
import {
	LinkRow,
	RadioRow,
	SettingsCard,
} from "@/components/molecules/SettingsList";
import { shareExport } from "@/features/perfil/data-export";
import { DELETE_CONFIRMATION } from "@/features/perfil/perfil.model";
import { lastQuizAttemptResultAtom } from "@/features/quiz/quiz.viewmodel";
import { classSessionsAtom } from "@/state/classroom";
import { GOOGLE_SCOPES } from "@/state/googleScopes";
import { loadReviewAtomAction } from "@/state/review";
import { trpc } from "@/utils/trpc";

type SheetView = "menu" | "reads" | "answers" | "account";

const TITLE: Record<SheetView, string> = {
	menu: "Controle de dados",
	reads: "O que o app lê",
	answers: "Apagar respostas dos quizzes",
	account: "Excluir conta e dados",
};

const TEXT = "text-[15px] leading-6";

function Outcome({ goes, stays }: { goes: string; stays: string }) {
	return (
		<View className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4">
			{[
				["O que some", goes],
				["O que fica", stays],
			].map(([title, text]) => (
				<View key={title} className="gap-0.5">
					<AppText
						variant="body"
						tone="primary"
						className="font-bold text-[15px]"
					>
						{title}
					</AppText>
					<AppText variant="body" tone="secondary" className={TEXT}>
						{text}
					</AppText>
				</View>
			))}
		</View>
	);
}

function AnswersView({
	busy,
	setBusy,
	onDone,
}: {
	busy: boolean;
	setBusy: (busy: boolean) => void;
	onDone: (message: string) => void;
}) {
	const sessions = useAtomValue(classSessionsAtom);
	const setLastResult = useSetAtom(lastQuizAttemptResultAtom);
	const reloadReview = useSetAtom(loadReviewAtomAction);
	/** Nulo = ainda não escolheu. Nada vem marcado. */
	const [target, setTarget] = useState<string | "all" | null>(null);
	const [understood, setUnderstood] = useState(false);
	const [failed, setFailed] = useState(false);

	async function erase() {
		if (!target || !understood || busy) return;
		setBusy(true);
		setFailed(false);
		try {
			const { deleted } = await trpc.account.deleteQuizAnswers.mutate({
				classSessionId: target === "all" ? undefined : target,
				confirm: true,
			});
			setLastResult(null);
			void reloadReview();
			onDone(
				deleted === 0
					? "Não havia respostas para apagar."
					: "Pronto, as respostas foram apagadas.",
			);
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	return (
		<>
			<Outcome
				goes="O que você respondeu, seus acertos e as datas de revisão. Esses quizzes também deixam de contar no ranking."
				stays="Suas notas, aulas, materiais e os próprios quizzes, que você pode refazer."
			/>
			<SettingsCard>
				<RadioRow
					testID="respostas-todas"
					title="Todas as aulas"
					selected={target === "all"}
					disabled={busy}
					onPress={() => setTarget("all")}
				/>
				{sessions.map((session) => (
					<RadioRow
						key={session.id}
						testID={`respostas-${session.id}`}
						title={`Só ${session.subject}`}
						description={session.semester}
						selected={target === session.id}
						disabled={busy}
						onPress={() => setTarget(session.id)}
					/>
				))}
			</SettingsCard>
			<Pressable
				testID="respostas-entendi"
				onPress={() => setUnderstood((value) => !value)}
				accessibilityRole="checkbox"
				accessibilityState={{ checked: understood }}
				className="min-h-12 flex-row items-center gap-3"
			>
				{understood ? (
					<CheckSquare size={22} color="accent" />
				) : (
					<Square size={22} color="muted" />
				)}
				<AppText variant="body" tone="primary" className="flex-1 text-[15px]">
					Entendi que não dá para desfazer
				</AppText>
			</Pressable>
			{failed ? (
				<AppText variant="body" tone="danger" className="text-sm">
					Não foi possível apagar agora. Verifique a conexão e tente de novo.
				</AppText>
			) : null}
			<SheetButton
				testID="respostas-apagar"
				label={busy ? "Apagando…" : "Apagar respostas"}
				tone="danger"
				onPress={erase}
				disabled={!target || !understood || busy}
				loading={busy}
			/>
		</>
	);
}

export type DataControlSheetProps = {
	onClose: () => void;
	/** Exclusão da conta em andamento, que também limpa o aparelho. */
	deletingAccount: boolean;
	errorMessage: string | null;
	onDeleteAccount: (confirmation: string) => void;
};

/** Monte só enquanto estiver aberta: assim cada abertura começa do menu, sem nada marcado. */
export function DataControlSheet({
	onClose,
	deletingAccount,
	errorMessage,
	onDeleteAccount,
}: DataControlSheetProps) {
	const [view, setView] = useState<SheetView>("menu");
	const [message, setMessage] = useState<string | null>(null);
	const [exporting, setExporting] = useState(false);
	const [erasing, setErasing] = useState(false);
	const [confirmation, setConfirmation] = useState("");
	const busy = deletingAccount || erasing;

	function open(next: SheetView) {
		setMessage(null);
		setConfirmation("");
		setView(next);
	}

	/** Botão voltar do Android: volta um passo por vez e nunca no meio de uma exclusão. */
	function handleBack() {
		if (busy) return;
		if (view === "menu") onClose();
		else open("menu");
	}

	async function download() {
		if (exporting) return;
		setExporting(true);
		setMessage(null);
		try {
			const result = await shareExport(await trpc.account.exportData.query());
			if (result === "unavailable") {
				setMessage("Baixar os dados precisa da versão nova do app.");
			}
		} catch {
			setMessage("Não foi possível baixar agora. Tente de novo em um minuto.");
		} finally {
			setExporting(false);
		}
	}

	return (
		<BottomSheet
			visible
			onClose={handleBack}
			contentKey={view}
			header={
				<View className="flex-row items-center gap-2">
					{view === "menu" ? null : (
						<Pressable
							testID="dados-voltar"
							onPress={handleBack}
							disabled={busy}
							accessibilityRole="button"
							accessibilityLabel="Voltar ao controle de dados"
							className="-ml-3 h-11 w-11 items-center justify-center"
						>
							<ChevronLeft size={20} color="foreground" />
						</Pressable>
					)}
					<AppText
						variant="heading"
						tone="primary"
						className="flex-1 font-bold text-lg"
						accessibilityRole="header"
					>
						{TITLE[view]}
					</AppText>
					<Pressable
						testID="dados-fechar"
						onPress={onClose}
						disabled={busy}
						accessibilityRole="button"
						accessibilityLabel="Fechar"
						className="-mr-3 h-11 w-11 items-center justify-center"
					>
						<X size={20} color="foreground" />
					</Pressable>
				</View>
			}
		>
			{view === "menu" ? (
				<>
					<SettingsCard>
						<LinkRow
							testID="dados-leitura"
							icon={<Eye size={20} color="accent" />}
							title="O que o app lê"
							onPress={() => open("reads")}
						/>
						<LinkRow
							testID="dados-baixar"
							icon={<Download size={20} color="accent" />}
							title={exporting ? "Preparando arquivo…" : "Baixar meus dados"}
							description="Um arquivo com o que a sua conta guarda."
							onPress={download}
						/>
						<LinkRow
							testID="dados-respostas"
							icon={<RotateCcw size={20} color="accent" />}
							title="Apagar respostas dos quizzes"
							onPress={() => open("answers")}
						/>
						<LinkRow
							testID="perfil-delete-account-button"
							icon={<Trash2 size={20} color="danger" />}
							title="Excluir minha conta e dados"
							onPress={() => open("account")}
						/>
					</SettingsCard>
					{message ? (
						<AppText
							testID="dados-mensagem"
							accessibilityLiveRegion="polite"
							variant="body"
							tone="primary"
							className={TEXT}
						>
							{message}
						</AppText>
					) : null}
					<AppText variant="body" tone="muted" className="text-sm leading-5">
						Ver, baixar e apagar seus dados é um direito seu (LGPD, art. 18).
						Seus materiais e notas não são usados para treinar modelos de IA.
					</AppText>
				</>
			) : null}

			{view === "reads" ? (
				<>
					<AppText variant="body" tone="secondary" className={TEXT}>
						São {GOOGLE_SCOPES.length} permissões, todas só de leitura. Nada é
						alterado no seu Classroom.
					</AppText>
					<View
						testID="perfil-scopes-list"
						className="gap-3 rounded-lg-card border border-border-subtle bg-surface-secondary p-4"
					>
						{GOOGLE_SCOPES.map((scope) => (
							<View key={scope.url} className="gap-0.5">
								<AppText variant="body" tone="primary" className="text-[15px]">
									{scope.label}
								</AppText>
								<AppText variant="mono" tone="muted" className="text-xs">
									{scope.technicalName}
								</AppText>
							</View>
						))}
					</View>
				</>
			) : null}

			{view === "answers" ? (
				<AnswersView
					busy={erasing}
					setBusy={setErasing}
					onDone={(text) => {
						open("menu");
						setMessage(text);
					}}
				/>
			) : null}

			{view === "account" ? (
				<>
					<Outcome
						goes="Sua conta, notas, pastas, respostas e sua escolha no ranking. O app também perde o acesso à sua conta Google."
						stays="Sua conta Google e tudo o que está no Classroom."
					/>
					<AppText variant="body" tone="secondary" className={TEXT}>
						Não dá para desfazer. Para confirmar, digite {DELETE_CONFIRMATION}.
					</AppText>
					<TextInput
						testID="perfil-delete-input"
						accessibilityLabel={`Digite ${DELETE_CONFIRMATION} para confirmar`}
						value={confirmation}
						onChangeText={setConfirmation}
						autoCapitalize="characters"
						autoCorrect={false}
						placeholder="Digite aqui…"
						placeholderTextColorClassName="accent-foreground-muted"
						editable={!busy}
						className="min-h-12 rounded-lg-card border border-border-subtle bg-surface-secondary px-3 text-[15px] text-foreground-primary"
					/>
					{errorMessage ? (
						<AppText
							testID="perfil-delete-error"
							variant="body"
							tone="danger"
							className="text-sm"
						>
							{errorMessage}
						</AppText>
					) : null}
					<SheetButton
						testID="perfil-confirm-delete"
						label={busy ? "Excluindo…" : "Excluir definitivamente"}
						tone="danger"
						onPress={() => onDeleteAccount(confirmation)}
						disabled={confirmation !== DELETE_CONFIRMATION || busy}
						loading={busy}
					/>
				</>
			) : null}
		</BottomSheet>
	);
}
