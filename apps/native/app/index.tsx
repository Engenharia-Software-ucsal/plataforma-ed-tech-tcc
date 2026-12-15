import { type Href, Redirect } from "expo-router";
import { useAtomValue } from "jotai";
import { currentUserAtom } from "@/state/auth";

export default function Index() {
	const user = useAtomValue(currentUserAtom);
	return <Redirect href={(user ? "/(tabs)/hoje" : "/login") as Href} />;
}
