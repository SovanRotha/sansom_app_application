import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { getStorageUrl, type FinancialAccount, type FinancialAccountTypeValue } from "@/lib/api";
import { formatRecordDate } from "@/lib/dates";
import { tap, Txt } from "./ui";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Money } from "./money";
import type { IconName } from "./ui";

type Look = { label: string; icon: IconName; colors: [string, string] };

/** The colours are dark in both themes, so the white text always reads well. */
const looks: Record<FinancialAccountTypeValue, Look> = {
  cash: { label: "Cash", icon: "cash", colors: ["#047857", "#064e3b"] },
  bank: { label: "Bank", icon: "business", colors: ["#c2410c", "#7c2d12"] },
  checking: { label: "Checking", icon: "business", colors: ["#c2410c", "#7c2d12"] },
  savings: { label: "Normal savings", icon: "leaf", colors: ["#0f766e", "#134e4a"] },
  fixed_savings: { label: "Fixed savings", icon: "lock-closed", colors: ["#92400e", "#451a03"] },
  credit_card: { label: "Credit card", icon: "card", colors: ["#334155", "#0f172a"] },
  investment: { label: "Investment", icon: "trending-up", colors: ["#4338ca", "#312e81"] },
  wallet: { label: "Wallet", icon: "wallet", colors: ["#be185d", "#831843"] },
  loan: { label: "Loan", icon: "document-text", colors: ["#9f1239", "#4c0519"] },
};

export function accountLook(account: FinancialAccount): Look {
  return looks[account.account_type] ?? looks.bank;
}

/** An account drawn like a bank card. */
export function AccountCard({ account, hidden, style, onPress }: { account: FinancialAccount; hidden?: boolean; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const look = accountLook(account);
  const logo = getStorageUrl(account.institution?.logo);
  const ending = account.account_number_masked?.replace(/[•*\s]/g, "");
  const soft = "rgba(255,255,255,0.82)";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${account.name}, ${look.label}`}
      onPress={() => {
        tap();
        if (onPress) onPress();
        else router.push({ pathname: "/account/[id]", params: { id: account.id } });
      }}
      style={({ pressed }) => [{ borderRadius: 22, overflow: "hidden", opacity: pressed ? 0.9 : account.is_active ? 1 : 0.6 }, style]}
    >
      <LinearGradient colors={look.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, minHeight: 164, justifyContent: "space-between" }}>
        <View style={{ position: "absolute", right: -46, top: -56, width: 170, height: 170, borderRadius: 85, backgroundColor: "rgba(255,255,255,0.07)" }} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {logo ? (
            <Image source={logo} style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "#ffffff" }} />
          ) : (
            <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={look.icon} size={18} color="#ffffff" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" color="#ffffff" numberOfLines={1}>{account.name}</Txt>
            <Txt size={12} color={soft} numberOfLines={1}>{[look.label, account.institution?.name, !account.is_active && "Not active"].filter(Boolean).join(" · ")}</Txt>
          </View>
        </View>
        <View>
          <Txt size={12} color={soft}>Balance</Txt>
          {typeof account.current_balance === "number" ? (
            <Money amount={account.current_balance} account={account} hidden={hidden} size={28} color="#ffffff" mutedColor={soft} />
          ) : (
            <Txt color="#ffffff" weight="medium">{account.current_balance === null ? "Needs an exchange rate" : "Not loaded"}</Txt>
          )}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
            <Txt size={12} color={soft} numeric>{ending ? `•••• ${ending}` : (account.currency?.code ?? "")}</Txt>
            {account.is_locked && account.matures_on && <Txt size={12} weight="semibold" color="#ffffff">Locked until {formatRecordDate(account.matures_on)}</Txt>}
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
