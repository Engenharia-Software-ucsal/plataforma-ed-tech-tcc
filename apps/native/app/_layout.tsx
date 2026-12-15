import "@/global.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { HeroUINativeProvider } from "heroui-native";
import { Provider as JotaiProvider } from "jotai";
import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useCSSVariable, useUniwind } from "uniwind";

import { AppThemeProvider } from "@/contexts/app-theme-context";
import { useAppFontsLoaded } from "@/hooks/use-fonts";
import { useSavedSession } from "@/hooks/use-saved-session";
import { onAppStateChange, queryClient } from "@/lib/query-client";
import { applySavedTheme } from "@/state/theme";

applySavedTheme();

export const unstable_settings = {
	// A entrada decide entre o login e as abas, conforme haja alguém conectado.
	initialRouteName: "index",
};

function StackLayout() {
	useSavedSession();
	const { theme } = useUniwind();
	const background = useCSSVariable("--color-surface-primary") as string;

	return (
		<>
			<StatusBar style={theme === "dark" ? "light" : "dark"} />
			<Stack
				screenOptions={{
					headerShown: false,
					contentStyle: { backgroundColor: background },
				}}
			>
				<Stack.Screen name="index" />
				<Stack.Screen name="login" />
				<Stack.Screen name="(tabs)" />
				<Stack.Screen name="aula-detalhes" />
				<Stack.Screen name="aula-materiais" />
				<Stack.Screen name="aula-documentos" />
				<Stack.Screen name="nota-detalhes" />
				<Stack.Screen name="lixeira" />
				<Stack.Screen name="quiz" />
				<Stack.Screen name="quiz-resultado" />
				<Stack.Screen name="notificacoes" />
				<Stack.Screen name="perfil" />
				<Stack.Screen name="avisos-config" />
				<Stack.Screen name="meu-jeito" />
				<Stack.Screen name="ranking" />
				<Stack.Screen name="ajuda" />
				<Stack.Screen
					name="modal"
					options={{ headerShown: true, title: "Modal", presentation: "modal" }}
				/>
			</Stack>
		</>
	);
}

export default function Layout() {
	const fontsLoaded = useAppFontsLoaded();

	useEffect(() => {
		const subscription = AppState.addEventListener(
			"change",
			(status: AppStateStatus) => onAppStateChange(status),
		);
		return () => subscription.remove();
	}, []);

	if (!fontsLoaded) {
		return null;
	}

	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<KeyboardProvider>
				<QueryClientProvider client={queryClient}>
					<JotaiProvider>
						<AppThemeProvider>
							<HeroUINativeProvider>
								<StackLayout />
							</HeroUINativeProvider>
						</AppThemeProvider>
					</JotaiProvider>
				</QueryClientProvider>
			</KeyboardProvider>
		</GestureHandlerRootView>
	);
}
