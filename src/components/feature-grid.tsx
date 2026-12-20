import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { useAppStatus } from "@/lib/app-status";
import type { Feature } from "@/lib/features";
import { useTheme, type Colors } from "@/lib/theme";
import { IconTile, tap, Txt } from "./ui";

export function toneColors(colors: Colors, tone: Feature["tone"]): [string, string] {
  return {
    orange: [colors.tintText, colors.tint],
    green: [colors.green, colors.greenTint],
    sky: [colors.sky, colors.skyTint],
    violet: [colors.violet, colors.violetTint],
    red: [colors.red, colors.redTint],
    amber: [colors.amberBar, colors.amberTint],
  }[tone] as [string, string];
}

/** Four services in a row, like the first screen of a bank app. */
export function FeatureGrid({ items }: { items: Feature[] }) {
  const { colors } = useTheme();
  const status = useAppStatus();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 18 }}>
      {items.filter(({ control }) => !control || status[control]).map((item) => {
        const [color, background] = toneColors(colors, item.tone);
        return (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => {
              tap();
              router.push(item.href);
            }}
            style={({ pressed }) => ({ width: "25%", alignItems: "center", gap: 7, opacity: pressed ? 0.6 : 1 })}
          >
            <IconTile icon={item.icon} color={color} background={background} size={52} />
            <Txt size={12} weight="medium" color="secondary" center numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ paddingHorizontal: 2 }}>{item.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
