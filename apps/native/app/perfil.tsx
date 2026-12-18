import { useRouter } from "expo-router";
import { PerfilScreen } from "@/features/perfil/PerfilScreen";

export default function Perfil() {
	const router = useRouter();
	return (
		<PerfilScreen
			onBack={() => router.back()}
			onSignOut={() => {
				// Fecha também as abas que ficaram embaixo: depois de sair não há para onde voltar.
				if (router.canDismiss()) router.dismissAll();
				router.replace("/login");
			}}
		/>
	);
}
