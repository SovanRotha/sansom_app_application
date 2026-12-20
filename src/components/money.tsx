import type { FinancialAccount } from "@/lib/api";
import { accountMoneyParts } from "@/lib/accounts";
import { Txt } from "./ui";

/** A large amount with smaller cents and currency. */
export function Money({ amount, account, size = 34, color = "text", mutedColor = "muted", hidden }: { amount: number; account: FinancialAccount; size?: number; color?: string; mutedColor?: string; hidden?: boolean }) {
  const { sign, before, whole, fraction, after } = accountMoneyParts(amount, account);
  if (hidden) return <Txt size={size} weight="semibold" color={color} accessibilityLabel="Hidden">••••••</Txt>;
  return (
    <Txt size={size} weight="semibold" color={color} numeric numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>
      {sign}
      {before}
      {whole}
      <Txt size={Math.round(size * 0.58)} weight="medium" color={mutedColor}>
        {fraction}
        {after}
      </Txt>
    </Txt>
  );
}
