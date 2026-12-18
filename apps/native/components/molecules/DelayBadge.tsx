import { Chip } from "@/components/atoms/Chip";
import { TriangleAlert } from "@/components/atoms/icons";

export function DelayBadge({ minutes }: { minutes: number }) {
	if (minutes <= 0) {
		return null;
	}
	return (
		<Chip
			label={`Atrasado ${minutes} min`}
			tone="warning"
			icon={<TriangleAlert size={11} color="warning" />}
		/>
	);
}
