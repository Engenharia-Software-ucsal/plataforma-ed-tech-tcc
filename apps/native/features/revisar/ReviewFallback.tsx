import { ActivityIndicator, View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { StateCard } from "@/components/molecules/StateCard";

/** Carregando ou sem resposta do servidor, igual em Hoje e Revisar. */
export function ReviewFallback({
	view,
	onRetry,
}: {
	view: "loading" | "error";
	onRetry: () => void;
}) {
	if (view === "error") {
		return (
			<StateCard
				title="Não deu para carregar"
				message="Verifique a conexão. Suas respostas continuam salvas."
				actionLabel="Tentar de novo"
				onAction={onRetry}
			/>
		);
	}
	return (
		<View className="flex-row items-center gap-3 py-4">
			<ActivityIndicator colorClassName="accent-accent-primary" />
			<AppText variant="body" tone="muted" className="text-sm">
				Vendo o que vale revisar...
			</AppText>
		</View>
	);
}
