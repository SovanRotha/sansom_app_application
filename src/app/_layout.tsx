import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { ToastProvider } from "@/components/toast";
import { Banner, Button, Empty } from "@/components/ui";
import { checkAppStatus, useAppStatus } from "@/lib/app-status";
import { SessionProvider, useSession } from "@/lib/session";
import { ThemeProvider, useTheme } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

function Navigation() {
  const { user, checking, problem, retry, signOut } = useSession();
  const { colors, name } = useTheme();
  const { maintenance_enabled: maintenance, maintenance_message: maintenanceMessage } = useAppStatus();
  const [fontsLoaded, fontError] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  const ready = (fontsLoaded || Boolean(fontError)) && (!checking || Boolean(problem));

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  if (maintenance && !user?.is_admin) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 12, backgroundColor: colors.background }}>
        <StatusBar style={name === "dark" ? "light" : "dark"} />
        <Empty icon="construct" title="We’ll be right back" text={maintenanceMessage} />
        <Button label="Try again" onPress={() => void checkAppStatus().then(retry)} />
      </View>
    );
  }
  if (problem && !user) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: colors.background }}>
        <Banner text={problem} />
        <Button label="Try again" busy={checking} onPress={retry} />
        <Button label="Sign in again" kind="quiet" onPress={() => void signOut()} />
      </View>
    );
  }
  return (
    <ToastProvider>
      <StatusBar style={name === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={Boolean(user)}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
        </Stack.Protected>
      </Stack>
    </ToastProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <SessionProvider>
        <Navigation />
      </SessionProvider>
    </ThemeProvider>
  );
}
