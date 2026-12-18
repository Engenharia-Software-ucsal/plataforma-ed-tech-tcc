import { useRouter } from "expo-router";
import { RankingScreen } from "@/features/ranking/RankingScreen";

export default function Ranking() {
	const router = useRouter();
	return <RankingScreen onBack={() => router.back()} />;
}
