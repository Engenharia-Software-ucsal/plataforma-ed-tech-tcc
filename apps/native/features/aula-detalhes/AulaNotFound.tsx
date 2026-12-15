import { useRouter } from "expo-router";
import { View } from "react-native";
import { Container } from "@/components/container";
import { BackHeader } from "@/components/molecules/BackHeader";
import { StateCard } from "@/components/molecules/StateCard";

export function AulaNotFound() {
	const router = useRouter();
	return (
		<Container className="bg-surface-primary">
			<View className="gap-5 p-5">
				<BackHeader title="Aula" onBack={() => router.back()} />
				<StateCard
					title="Não encontramos esta aula"
					message="Volte para Aulas e toque em Atualizar para buscar no Classroom."
				/>
			</View>
		</Container>
	);
}
