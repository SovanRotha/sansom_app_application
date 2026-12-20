import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";
import { success, Txt } from "./ui";

type Toast = { text: string; action?: { label: string; onPress: () => void } };
const ToastContext = createContext<((toast: Toast) => void) | null>(null);

/** A short message above the bottom bar, which can offer to undo. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((next: Toast) => {
    success();
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <View pointerEvents="box-none" style={{ position: "absolute", left: 16, right: 16, bottom: insets.bottom + 92, alignItems: "center" }}>
          <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%", backgroundColor: colors.text, borderRadius: 16, paddingLeft: 16, paddingRight: 6, minHeight: 48 }}>
            <Txt size={14} weight="medium" color="background" numberOfLines={1} style={{ flexShrink: 1, paddingRight: toast.action ? 0 : 10 }}>{toast.text}</Txt>
            {toast.action && (
              <Pressable accessibilityRole="button" hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 8 }} onPress={() => { const { onPress } = toast.action!; setToast(null); onPress(); }}>
                <Txt size={14} weight="bold" color="background" style={{ textDecorationLine: "underline" }}>{toast.action.label}</Txt>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error("useToast must be used inside ToastProvider.");
  return show;
}
