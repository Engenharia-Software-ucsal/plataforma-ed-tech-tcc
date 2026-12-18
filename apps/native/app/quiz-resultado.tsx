import { type Href, useRouter } from "expo-router";
import { QuizResultadoScreen } from "@/features/quiz-resultado/QuizResultadoScreen";

export default function QuizResultado() {
	const router = useRouter();
	return (
		<QuizResultadoScreen
			// O resultado entra no lugar do quiz: voltar leva à tela que abriu o quiz.
			onBack={() =>
				router.canGoBack()
					? router.back()
					: router.replace("/(tabs)/hoje" as Href)
			}
		/>
	);
}
