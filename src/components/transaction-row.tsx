import { router } from "expo-router";
import { View } from "react-native";
import type { FinancialAccount, Transaction, TransactionCategory } from "@/lib/api";
import { formatAccountMoney } from "@/lib/accounts";
import { categoryEmoji } from "@/lib/category-icons";
import { typeOf } from "@/lib/data";
import { parseRecordDate, toLocalInput } from "@/lib/dates";
import { dayMonth, formatNumber } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { IconTile, Row, Txt } from "./ui";

/** One transaction. Give `account` to show it from that account's side. */
export function TransactionRow({ transaction, accounts, categories, account, first, hidden, withDay }: { transaction: Transaction; accounts: FinancialAccount[]; categories: TransactionCategory[]; account?: FinancialAccount; first?: boolean; hidden?: boolean; withDay?: boolean }) {
  const { colors } = useTheme();
  const type = typeOf(transaction);
  const source = accounts.find((item) => item.id === transaction.account_id);
  const destination = accounts.find((item) => item.id === transaction.transfer_account_id);
  const category = categories.find((item) => item.id === transaction.category_id);
  const arrives = type === "transfer" && account !== undefined && account.id === transaction.transfer_account_id;
  const isIn = type === "income" || arrives;
  const shown = arrives ? account : source;
  const amount = Number(arrives ? (transaction.transfer_amount ?? transaction.amount) : transaction.amount);
  const sign = isIn ? "+" : type === "expense" || account ? "−" : "";
  const time = toLocalInput(transaction.transaction_date).slice(11);
  const place = type === "transfer" ? [source?.name, destination?.name].filter(Boolean).join(" → ") : account ? category?.name : source?.name;
  const look = isIn
    ? { icon: "arrow-down" as const, color: colors.green, background: colors.greenTint }
    : type === "transfer"
      ? { icon: "swap-horizontal" as const, color: colors.sky, background: colors.skyTint }
      : { icon: "arrow-up" as const, color: colors.tintText, background: colors.tint };
  return (
    <Row
      first={first}
      onPress={() => router.push({ pathname: "/records/[resource]/form", params: { resource: "transactions", id: transaction.id } })}
      left={<IconTile {...look} emoji={type === "transfer" ? null : categoryEmoji(category?.icon ?? null)} />}
      title={transaction.description || category?.name || { expense: "Money out", income: "Money in", transfer: "Transfer" }[type]}
      subtitle={[withDay && dayMonth(parseRecordDate(transaction.transaction_date)), place, time].filter(Boolean).join(" · ")}
      right={
        <View style={{ alignItems: "flex-end" }}>
          <Txt weight="semibold" numeric color={isIn ? "green" : "text"}>
            {hidden ? "••••" : `${sign}${shown ? formatAccountMoney(amount, shown) : formatNumber(amount)}`}
          </Txt>
        </View>
      }
    />
  );
}
