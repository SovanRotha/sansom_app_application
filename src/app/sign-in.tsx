import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { LayoutAnimation, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "@/components/brand";
import { Banner, Button, FieldLabel, Input, Segmented, Txt } from "@/components/ui";
import { authApi, errorMessage } from "@/lib/api";
import { useAppStatus } from "@/lib/app-status";
import { useKeyboardHeight } from "@/lib/keyboard";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Mode = "login" | "register";

export default function SignIn() {
  const { colors } = useTheme();
  const { setUser } = useSession();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The top is smaller while typing, so the button stays above the keyboard. */
  const keyboard = useKeyboardHeight();
  const typing = keyboard > 0;
  const { registration_enabled: canRegister } = useAppStatus();
  const registering = canRegister && mode === "register";

  function switchMode(next: Mode) {
    if (Platform.OS !== "web") LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
    setMode(next);
    setError(null);
  }

  async function submit() {
    if (!email.trim() || !password || (registering && !name.trim())) {
      setError("Please fill in every field.");
      return;
    }
    if (password.length < 8) {
      setError("The password needs at least 8 characters.");
      return;
    }
    if (registering && password !== confirmation) {
      setError("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const credentials = { email: email.trim(), password };
      const { user } = registering
        ? await authApi.register({ ...credentials, name: name.trim(), password_confirmation: confirmation })
        : await authApi.login(credentials);
      // The full record, with the profile photo and settings.
      setUser(await authApi.me().catch(() => user));
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <LinearGradient colors={colors.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + (typing ? 4 : 28), paddingBottom: typing ? 40 : 60, paddingHorizontal: 24, gap: 14 }}>
        {!typing && <Logo size={52} />}
        <View>
          <Txt accessibilityRole="header" size={28} weight="bold" color="#ffffff">{registering ? "Create your account" : "Welcome back"}</Txt>
          {!typing && (
            <Txt color="#ffedd5" style={{ marginTop: 4 }}>
              {registering ? "All your accounts, budgets and goals in one place." : "Sign in to manage your money with Sansom."}
            </Txt>
          )}
        </View>
      </LinearGradient>
      <View style={{ flex: 1, paddingBottom: keyboard, marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.background, overflow: "hidden" }}>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 24, paddingBottom: insets.bottom + 24, gap: 16 }}>
          {canRegister && <Segmented value={mode} onChange={switchMode} options={[{ value: "login", label: "Sign in" }, { value: "register", label: "Register" }]} />}
          {registering && (
            <FieldLabel label="Name" required>
              <Input value={name} onChangeText={setName} placeholder="e.g. Alex Morgan" autoComplete="name" textContentType="name" accessibilityLabel="Name" />
            </FieldLabel>
          )}
          <FieldLabel label="Email" required>
            <Input value={email} onChangeText={setEmail} placeholder="e.g. alex@example.com" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="username" accessibilityLabel="Email" />
          </FieldLabel>
          <FieldLabel label="Password" required>
            <Input value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry autoCapitalize="none" autoComplete={registering ? "new-password" : "current-password"} accessibilityLabel="Password" onSubmitEditing={() => !registering && void submit()} />
          </FieldLabel>
          {registering && (
            <FieldLabel label="Confirm password" required>
              <Input value={confirmation} onChangeText={setConfirmation} placeholder="Type it again" secureTextEntry autoCapitalize="none" autoComplete="new-password" accessibilityLabel="Confirm password" />
            </FieldLabel>
          )}
          {error && <Banner text={error} />}
          <Button label={registering ? "Create account" : "Sign in"} busy={busy} onPress={() => void submit()} />
        </ScrollView>
      </View>
    </View>
  );
}
