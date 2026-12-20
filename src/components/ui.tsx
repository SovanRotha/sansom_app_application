import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { goBack } from "@/lib/go-back";
import { useAndroidKeyboardOpen, useKeyboardHeight } from "@/lib/keyboard";
import { fonts, useTheme, type Colors } from "@/lib/theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];
export const GUTTER = 16;

type TxtProps = TextProps & {
  size?: number;
  weight?: keyof typeof fonts;
  color?: keyof Colors | (string & {});
  center?: boolean;
  numeric?: boolean;
};

/** All text goes through here, for the font and the theme's colours. */
export function Txt({ size = 15, weight = "regular", color = "text", center, numeric, style, ...props }: TxtProps) {
  const { colors } = useTheme();
  const named = colors[color as keyof Colors];
  return (
    <Text
      maxFontSizeMultiplier={1.3}
      {...props}
      style={[
        {
          fontFamily: fonts[weight],
          fontSize: size,
          lineHeight: Math.round(size * (size > 22 ? 1.2 : 1.42)),
          color: typeof named === "string" ? named : color,
          letterSpacing: size > 20 ? -0.5 : 0,
          textAlign: center ? "center" : undefined,
          fontVariant: numeric ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}

export function tap() {
  if (Platform.OS !== "web") void Haptics.selectionAsync();
}

export function success() {
  if (Platform.OS !== "web") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: colors.border,
          padding: padded ? 16 : 0,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  icon,
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary" | "danger" | "quiet";
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const look = {
    primary: { background: colors.primary, border: colors.primary, text: colors.onPrimary },
    secondary: { background: colors.surface, border: colors.border, text: colors.text },
    danger: { background: colors.redTint, border: colors.redTint, text: colors.red },
    quiet: { background: "transparent", border: "transparent", text: colors.tintText },
  }[kind];
  const isOff = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isOff, busy }}
      disabled={isOff}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 50,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: look.border,
          backgroundColor: look.background,
          paddingHorizontal: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: isOff ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={look.text} /> : icon && <Ionicons name={icon} size={18} color={look.text} />}
      <Txt weight="semibold" color={look.text} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = "text",
  background,
  badge,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: keyof Colors | (string & {});
  background?: string;
  badge?: number;
}) {
  const { colors } = useTheme();
  const named = colors[color as keyof Colors];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} new` : label}
      hitSlop={4}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: background ?? "transparent",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={icon} size={22} color={typeof named === "string" ? named : color} />
      {Boolean(badge) && (
        <View style={{ position: "absolute", top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
          <Txt size={11} weight="bold" color="#b93a0b" style={{ lineHeight: 14 }}>
            {badge! > 99 ? "99+" : badge}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** A rounded square with an icon, the same in the grid, lists and menus. */
export function IconTile({ icon, emoji, color, background, size = 44 }: { icon?: IconName; emoji?: string | null; color: string; background: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: background, alignItems: "center", justifyContent: "center" }}>
      {emoji ? <Text style={{ fontSize: size * 0.45 }}>{emoji}</Text> : <Ionicons name={icon ?? "ellipse"} size={size * 0.5} color={color} />}
    </View>
  );
}

export function Banner({ text, tone = "error", action }: { text: string; tone?: "error" | "success" | "warning" | "info"; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  const [background, color] = {
    error: [colors.redTint, colors.red],
    success: [colors.greenTint, colors.green],
    warning: [colors.amberTint, colors.amber],
    info: [colors.skyTint, colors.sky],
  }[tone];
  return (
    <View accessibilityRole={tone === "error" ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ backgroundColor: background, borderRadius: 14, padding: 14, gap: 6 }}>
      <Txt size={14} color={color}>{text}</Txt>
      {action && (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8}>
          <Txt size={14} weight="semibold" color={color} style={{ textDecorationLine: "underline" }}>{action.label}</Txt>
        </Pressable>
      )}
    </View>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text: string; action?: { label: string; onPress: () => void } }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 24, gap: 8 }}>
      <IconTile icon={icon} color={colors.tintText} background={colors.tint} size={60} />
      <Txt size={17} weight="semibold" center style={{ marginTop: 6 }}>{title}</Txt>
      <Txt size={14} color="muted" center>{text}</Txt>
      {action && <Button label={action.label} onPress={action.onPress} style={{ marginTop: 10 }} />}
    </View>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingVertical: 48, alignItems: "center", gap: 12 }}>
      <ActivityIndicator color={colors.primary} />
      <Txt size={14} color="muted">{label}</Txt>
    </View>
  );
}

export function Progress({ value, color, label }: { value: number; color: string; label: string }) {
  const { colors } = useTheme();
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ now: percent, min: 0, max: 100 }} style={{ height: 8, borderRadius: 4, backgroundColor: colors.sunken, overflow: "hidden" }}>
      <View style={{ width: `${percent}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32 }}>
      <Txt accessibilityRole="header" size={17} weight="semibold">{title}</Txt>
      {action && (
        <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress}>
          <Txt size={14} weight="semibold" color="tintText">{action.label}</Txt>
        </Pressable>
      )}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", backgroundColor: colors.sunken, borderRadius: 14, padding: 4 }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => {
              tap();
              onChange(option.value);
            }}
            style={{ flex: 1, minHeight: 40, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: selected ? colors.surface : "transparent" }}
          >
            <Txt size={14} weight="semibold" color={selected ? "tintText" : "muted"} numberOfLines={1}>{option.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({ label, selected, onPress, emoji, icon }: { label: string; selected?: boolean; onPress: () => void; emoji?: string | null; icon?: IconName }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={{
        minHeight: 40,
        maxWidth: "100%",
        paddingHorizontal: 14,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.tint : colors.surface,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
      }}
    >
      {emoji ? <Text style={{ fontSize: 15 }}>{emoji}</Text> : icon && <Ionicons name={icon} size={16} color={selected ? colors.tintText : colors.muted} />}
      <Txt size={14} weight="medium" color={selected ? "tintText" : "secondary"} numberOfLines={1} style={{ flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  );
}

/** A list line: tile, two lines of text, and something on the right. */
export function Row({
  left,
  title,
  subtitle,
  right,
  onPress,
  first,
}: {
  left?: ReactNode;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  first?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 64,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.sunken,
        backgroundColor: pressed ? colors.sunken : "transparent",
      })}
    >
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt weight="medium" numberOfLines={1}>{title}</Txt>
        {Boolean(subtitle) && <Txt size={13} color="muted" numberOfLines={1}>{subtitle}</Txt>}
      </View>
      {right}
    </Pressable>
  );
}

export function Chevron() {
  const { colors } = useTheme();
  return <Ionicons name="chevron-forward" size={18} color={colors.muted} />;
}

/** The frame of every screen except Home: a title, a way back, and content that scrolls. */
export function Screen({
  title,
  children,
  right,
  back = true,
  closes,
  refreshing,
  onRefresh,
  footer,
  scroll = true,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
  back?: boolean;
  /** Shown over another screen, so it closes instead of going back. */
  closes?: boolean;
  refreshing?: boolean;
  onRefresh?: () => Promise<void> | void;
  footer?: ReactNode;
  scroll?: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const androidKeyboard = useAndroidKeyboardOpen();
  const [pulled, setPulled] = useState(false);
  // An iPhone sheet starts below the status bar already.
  const top = closes && Platform.OS === "ios" ? 10 : insets.top + 6;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: keyboard }}>
      <View style={{ paddingTop: top, paddingBottom: 8, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.background }}>
        {back ? (
          <IconButton icon={closes ? "close" : "chevron-back"} label={closes ? "Close" : "Back"} onPress={() => goBack()} />
        ) : (
          <View style={{ width: 8 }} />
        )}
        <Txt accessibilityRole="header" size={back ? 18 : 26} weight="semibold" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
        {right}
      </View>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={{ padding: GUTTER, paddingTop: 8, paddingBottom: footer ? 16 : insets.bottom + 32, gap: 16 }}
          refreshControl={
            onRefresh && (
              <RefreshControl
                refreshing={pulled && Boolean(refreshing)}
                tintColor={colors.primary}
                colors={[colors.primary]}
                onRefresh={() => {
                  setPulled(true);
                  void Promise.resolve(onRefresh()).finally(() => setPulled(false));
                }}
              />
            )
          }
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
      {footer && (
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: keyboard ? 12 : Math.max(insets.bottom, 12) + (androidKeyboard ? 12 : 0), borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface }}>
          {footer}
        </View>
      )}
    </View>
  );
}

/** A panel from the bottom of the screen, for choices and short forms. */
export function Sheet({ open, onClose, title, children, scroll = true }: { open: boolean; onClose: () => void; title: string; children: ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end", paddingBottom: keyboard }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim }} />
        <View accessibilityViewIsModal style={{ maxHeight: "86%", backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingBottom: Math.max(insets.bottom, 12) }}>
          <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.strongBorder, marginTop: 10 }} />
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 10, paddingVertical: 8 }}>
            <Txt accessibilityRole="header" size={18} weight="semibold" style={{ flex: 1 }} numberOfLines={1}>{title}</Txt>
            <IconButton icon="close" label="Close" color="muted" onPress={onClose} />
          </View>
          {scroll ? (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 16 }}>{children}</ScrollView>
          ) : (
            children
          )}
        </View>
      </View>
    </Modal>
  );
}

export function FieldLabel({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} weight="medium" color="secondary">
        {label}
        {!required && <Txt size={13} color="muted">  optional</Txt>}
      </Txt>
      {children}
      {hint && <Txt size={13} color="muted">{hint}</Txt>}
    </View>
  );
}

export function useInputStyle(): StyleProp<TextStyle> {
  const { colors } = useTheme();
  return {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
  };
}

export function Input({ style, ...props }: TextInputProps) {
  const { colors, name } = useTheme();
  const [focused, setFocused] = useState(false);
  const base = useInputStyle();
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      selectionColor={colors.primary}
      keyboardAppearance={name}
      maxFontSizeMultiplier={1.3}
      {...props}
      onFocus={(event) => {
        setFocused(true);
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        props.onBlur?.(event);
      }}
      style={[base, props.multiline && { minHeight: 96, textAlignVertical: "top" }, focused && { borderColor: colors.primary }, style]}
    />
  );
}

export function ToggleRow({ label, description, value, onChange, first }: { label: string; description?: string; value: boolean; onChange: (value: boolean) => void; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: colors.sunken }}>
      <View style={{ flex: 1 }}>
        <Txt weight="medium">{label}</Txt>
        {description && <Txt size={13} color="muted">{description}</Txt>}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.strongBorder }} thumbColor="#ffffff" />
    </View>
  );
}
