import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { readStored, writeStored } from "./storage";

const light = {
  background: "#f8fafc",
  surface: "#ffffff",
  sunken: "#f1f5f9",
  border: "#e2e8f0",
  strongBorder: "#cbd5e1",
  text: "#0f172a",
  secondary: "#475569",
  muted: "#64748b",
  primary: "#ea580c",
  onPrimary: "#ffffff",
  tint: "#fff7ed",
  tintBorder: "#fed7aa",
  tintText: "#c2410c",
  green: "#047857",
  greenTint: "#ecfdf5",
  red: "#be123c",
  redTint: "#fff1f2",
  amber: "#78350f",
  amberTint: "#fffbeb",
  amberBar: "#b45309",
  sky: "#075985",
  skyTint: "#f0f9ff",
  violet: "#4f46e5",
  violetTint: "#eef2ff",
  scrim: "rgba(15, 23, 42, 0.5)",
  hero: ["#d9480f", "#b93a0b", "#7c2d12"] as [string, string, string],
  charts: ["#ea6a1f", "#db4a93", "#d99a00", "#257de0", "#e5484d", "#6a4ce2", "#00a383"],
  chartOther: "#94a3b8",
  income: "#059669",
  expense: "#ea580c",
  balance: "#4f46e5",
  heat: ["#ffedd5", "#fdd0a0", "#fba95f", "#f97316"],
  heatInk: ["#0f172a", "#0f172a", "#0f172a", "#0f172a"],
};

export type Colors = typeof light;

const dark: Colors = {
  background: "#0d1017",
  surface: "#161a26",
  sunken: "#212737",
  border: "#2a3144",
  strongBorder: "#3d465c",
  text: "#f1f3f8",
  secondary: "#b4bccb",
  muted: "#9aa3b5",
  primary: "#ea580c",
  onPrimary: "#ffffff",
  tint: "#2b1d15",
  tintBorder: "#5f3a1c",
  tintText: "#fdba74",
  green: "#6ee7b7",
  greenTint: "#10271f",
  red: "#fda4af",
  redTint: "#2d171c",
  amber: "#fef3c7",
  amberTint: "#2a2112",
  amberBar: "#fcd34d",
  sky: "#bae6fd",
  skyTint: "#10232f",
  violet: "#a5b4fc",
  violetTint: "#1d2140",
  scrim: "rgba(0, 0, 0, 0.65)",
  hero: ["#a83c0d", "#7c2d12", "#3b1508"],
  charts: ["#e8722a", "#e2609c", "#cf8f10", "#2f9fd8", "#ee5d5a", "#8f7cf0", "#14a88a"],
  chartOther: "#6b7488",
  income: "#14a88a",
  expense: "#e8722a",
  balance: "#7c83f5",
  heat: ["#3f2918", "#74431f", "#e8843c", "#ffcf9e"],
  heatInk: ["#f8f9fc", "#f8f9fc", "#160d06", "#160d06"],
};

export const fonts = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
};

export type ThemeName = "light" | "dark";
type ThemeValue = { colors: Colors; name: ThemeName; setTheme: (name: ThemeName) => void };

const THEME_KEY = "sansom_theme";
const ThemeContext = createContext<ThemeValue | null>(null);

/** Follows the phone until a look is chosen in the app. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const phoneTheme = useColorScheme();
  const [chosen, setChosen] = useState<ThemeName | null>(null);

  useEffect(() => {
    void readStored(THEME_KEY).then((kept) => {
      if (kept === "light" || kept === "dark") setChosen(kept);
    });
  }, []);

  const name = chosen ?? (phoneTheme === "dark" ? "dark" : "light");
  const setTheme = (next: ThemeName) => {
    setChosen(next);
    void writeStored(THEME_KEY, next);
  };
  return <ThemeContext value={{ colors: name === "dark" ? dark : light, name, setTheme }}>{children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  const value = use(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider.");
  return value;
}
