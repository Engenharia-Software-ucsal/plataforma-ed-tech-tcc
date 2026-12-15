import { useRouter } from "expo-router";
import { AvisosConfigScreen } from "@/features/avisos-config/AvisosConfigScreen";

export default function AvisosConfig() {
	const router = useRouter();
	return <AvisosConfigScreen onBack={() => router.back()} />;
}
