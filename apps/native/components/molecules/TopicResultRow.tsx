import { View } from "react-native";
import { AppText } from "@/components/atoms/AppText";
import { CircleCheckBig, RotateCcw } from "@/components/atoms/icons";

type Outcome = "sabia" | "chute" | "rever";

const LABEL: Record<Outcome, string> = {
	sabia: "Acertou",
	chute: "Acertou no chute",
	rever: "Vale rever",
};

export function TopicResultRow({
	label,
	outcome,
	source,
}: {
	label: string;
	outcome: Outcome;
	/** Documento onde rever o assunto. */
	source?: string;
}) {
	const known = outcome === "sabia";
	return (
		<View className="min-h-12 flex-row items-center gap-3 py-3">
			{known ? (
				<CircleCheckBig size={18} color="success" />
			) : (
				<RotateCcw size={18} color="warning" />
			)}
			<View className="flex-1 gap-0.5">
				<AppText variant="body" tone="primary" className="text-[15px]">
					{label}
				</AppText>
				{source && !known ? (
					<AppText variant="body" tone="muted" className="text-[13px]">
						Está em {source}
					</AppText>
				) : null}
			</View>
			<AppText
				variant="body"
				tone={known ? "success" : "warning"}
				className="font-semibold text-sm"
			>
				{LABEL[outcome]}
			</AppText>
		</View>
	);
}
