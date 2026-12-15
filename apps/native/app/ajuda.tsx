import { useRouter } from "expo-router";
import { AjudaScreen } from "@/features/ajuda/AjudaScreen";

export default function Ajuda() {
	const router = useRouter();
	return <AjudaScreen onBack={() => router.back()} />;
}
