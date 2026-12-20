import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Avatar } from "@/components/avatar";
import { FeatureGrid } from "@/components/feature-grid";
import { Button, Card, Chevron, Screen, Segmented, Txt } from "@/components/ui";
import { userSettingsApi } from "@/lib/api";
import { confirm } from "@/lib/confirm";
import { featureGroups } from "@/lib/features";
import { useSession, useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

export default function MenuScreen() {
  const user = useUser();
  const { setUser, signOut } = useSession();
  const { name, setTheme } = useTheme();

  function changeTheme(theme: "light" | "dark") {
    setTheme(theme);
    if (!user.settings) return;
    // The phone already shows it; the server keeps it for the website.
    userSettingsApi
      .update(user.settings.id, { theme })
      .then((settings) => setUser({ ...user, settings: { ...user.settings!, ...settings } }))
      .catch(() => undefined);
  }

  return (
    <Screen title="Menu" back={false}>
      <Pressable accessibilityRole="button" accessibilityLabel="Profile and settings" onPress={() => router.push("/profile")} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar user={user} size={52} />
          <View style={{ flex: 1 }}>
            <Txt size={17} weight="semibold" numberOfLines={1}>{user.name}</Txt>
            <Txt size={13} color="muted" numberOfLines={1}>Profile and settings</Txt>
          </View>
          <Chevron />
        </Card>
      </Pressable>
      {featureGroups.map((group) => (
        <Card key={group.title} style={{ gap: 16 }}>
          <Txt accessibilityRole="header" weight="semibold">{group.title}</Txt>
          <FeatureGrid items={group.items} />
        </Card>
      ))}
      <Card style={{ gap: 12 }}>
        <Txt accessibilityRole="header" weight="semibold">Appearance</Txt>
        <Segmented value={name} onChange={changeTheme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
      </Card>
      <Button label="Sign out" icon="log-out-outline" kind="danger" onPress={() => confirm("Sign out?", "You can sign in again at any time.", "Sign out", () => void signOut())} />
    </Screen>
  );
}
