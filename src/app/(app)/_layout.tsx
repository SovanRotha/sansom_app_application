import { Stack } from "expo-router";
import { useTheme } from "@/lib/theme";

export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add" options={{ presentation: "modal" }} />
      <Stack.Screen name="records/[resource]/form" options={{ presentation: "modal" }} />
      <Stack.Screen name="scan" options={{ presentation: "modal", gestureEnabled: false }} />
    </Stack>
  );
}
