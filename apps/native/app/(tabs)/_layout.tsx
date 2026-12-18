import { Tabs } from "expo-router";
import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";
import { BookOpen, FileText, Home, RotateCcw } from "@/components/atoms/icons";
import { useNoticeScheduler } from "@/features/avisos-config/useNoticeScheduler";
import { ensureClassroomSyncedAtomAction } from "@/state/classroom";

const ICON_SIZE = 22;
const BAR_HEIGHT = 60;

export default function TabLayout() {
	const insets = useSafeAreaInsets();
	const [active, inactive, background, border] = useCSSVariable([
		"--color-accent-primary",
		"--color-foreground-muted",
		"--color-surface-primary",
		"--color-border-subtle",
	]) as string[];

	const ensureSynced = useSetAtom(ensureClassroomSyncedAtomAction);
	useEffect(() => {
		void ensureSynced();
	}, [ensureSynced]);
	useNoticeScheduler();

	return (
		<Tabs
			initialRouteName="hoje"
			screenOptions={{
				headerShown: false,
				tabBarActiveTintColor: active,
				tabBarInactiveTintColor: inactive,
				tabBarStyle: {
					height: BAR_HEIGHT + insets.bottom,
					paddingTop: 4,
					backgroundColor: background,
					borderTopColor: border,
				},
				tabBarLabelStyle: { fontFamily: "AtkinsonHyperlegible", fontSize: 13 },
			}}
		>
			<Tabs.Screen
				name="hoje"
				options={{
					title: "Hoje",
					tabBarIcon: ({ focused }) => (
						<Home size={ICON_SIZE} color={focused ? "accent" : "muted"} />
					),
				}}
			/>
			<Tabs.Screen
				name="aulas"
				options={{
					title: "Aulas",
					tabBarIcon: ({ focused }) => (
						<BookOpen size={ICON_SIZE} color={focused ? "accent" : "muted"} />
					),
				}}
			/>
			<Tabs.Screen
				name="revisar"
				options={{
					title: "Revisar",
					tabBarIcon: ({ focused }) => (
						<RotateCcw size={ICON_SIZE} color={focused ? "accent" : "muted"} />
					),
				}}
			/>
			<Tabs.Screen
				name="notas"
				options={{
					title: "Notas",
					tabBarIcon: ({ focused }) => (
						<FileText size={ICON_SIZE} color={focused ? "accent" : "muted"} />
					),
				}}
			/>
		</Tabs>
	);
}
