import { useRouter } from "expo-router";
import { MeuJeitoScreen } from "@/features/meu-jeito/MeuJeitoScreen";

export default function MeuJeito() {
	const router = useRouter();
	return <MeuJeitoScreen onBack={() => router.back()} />;
}
