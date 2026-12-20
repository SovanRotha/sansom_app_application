import Ionicons from "@expo/vector-icons/Ionicons";
import { router, Tabs } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap, Txt, type IconName } from "@/components/ui";
import { useAndroidKeyboardOpen } from "@/lib/keyboard";
import { useTheme } from "@/lib/theme";

const tabs: Record<string, { label: string; icon: IconName; active: IconName }> = {
  index: { label: "Home", icon: "home-outline", active: "home" },
  accounts: { label: "Accounts", icon: "wallet-outline", active: "wallet" },
  ai: { label: "AI", icon: "sparkles-outline", active: "sparkles" },
  menu: { label: "Menu", icon: "grid-outline", active: "grid" },
};

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const typing = useAndroidKeyboardOpen();
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      tabBar={({ state, emitter, navigateToTab }) => {
        // Android would lift the tabs above the keyboard.
        if (typing) return null;
        const buttons = state.routes.map((route, index) => {
          const tab = tabs[route.name];
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={() => {
                tap();
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 2, paddingTop: 8, minHeight: 56 }}
            >
              <Ionicons name={focused ? tab.active : tab.icon} size={24} color={focused ? colors.tintText : colors.muted} />
              <Txt size={11} weight={focused ? "semibold" : "medium"} color={focused ? "tintText" : "muted"} maxFontSizeMultiplier={1.1}>{tab.label}</Txt>
            </Pressable>
          );
        });
        buttons.splice(
          2,
          0,
          <View key="add" style={{ flex: 1, alignItems: "center" }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add transaction"
              onPress={() => {
                tap();
                router.push("/add");
              }}
              style={({ pressed }) => ({ width: 56, height: 56, marginTop: -16, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderWidth: 4, borderColor: colors.surface, opacity: pressed ? 0.8 : 1 })}
            >
              <Ionicons name="add" size={30} color={colors.onPrimary} />
            </Pressable>
          </View>,
        );
        return (
          <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom - 6, 6), paddingHorizontal: 6 }}>
            {buttons}
          </View>
        );
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="accounts" />
      <Tabs.Screen name="ai" />
      <Tabs.Screen name="menu" />
    </Tabs>
  );
}
