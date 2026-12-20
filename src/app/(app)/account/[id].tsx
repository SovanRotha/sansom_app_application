import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { AccountCard } from "@/components/account-card";
import { useShowMore } from "@/components/show-more";
import { TransactionRow } from "@/components/transaction-row";
import { Banner, Card, Empty, IconButton, Loading, Progress, Screen, SectionTitle, tap, Txt, type IconName } from "@/components/ui";
import { accountMovements, formatAccountMoney } from "@/lib/accounts";
import { useAccounts, useCategories, useTransactions, type TransactionType } from "@/lib/data";
import { formatRecordDate, parseRecordDate } from "@/lib/dates";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

const moves: { type: TransactionType; label: string; icon: IconName }[] = [
  { type: "income", label: "Money in", icon: "arrow-down" },
  { type: "expense", label: "Money out", icon: "arrow-up" },
  { type: "transfer", label: "Transfer", icon: "swap-horizontal" },
];

export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const user = useUser();
  const accounts = useAccounts();
  const transactions = useTransactions(user.id);
  const categories = useCategories(user.id);
  const account = accounts.data?.find((item) => item.id === Number(id));
  const movements = account ? accountMovements(account, transactions.data ?? []) : [];
  const { shown, more } = useShowMore(movements);

  if (!account) {
    return (
      <Screen title="Account">
        {accounts.error ? <Banner text={accounts.error} action={{ label: "Try again", onPress: () => void accounts.reload() }} /> : accounts.data ? <Empty icon="wallet" title="Account not found" text="It may have been deleted." /> : <Loading />}
      </Screen>
    );
  }

  const now = new Date();
  const thisMonth = movements.filter(({ date }) => date <= now && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear());
  const moneyIn = thisMonth.reduce((sum, { amount }) => sum + Math.max(0, amount), 0);
  const moneyOut = thisMonth.reduce((sum, { amount }) => sum + Math.min(0, amount), 0);
  const edit = () => router.push({ pathname: "/records/[resource]/form", params: { resource: "accounts", id: account.id } });
  const start = parseRecordDate(account.opening_balance_date).getTime();
  const end = account.matures_on ? parseRecordDate(account.matures_on).getTime() : 0;

  return (
    <Screen title={account.name} right={<IconButton icon="create-outline" label={`Edit ${account.name}`} onPress={edit} />} refreshing={accounts.loading} onRefresh={async () => void (await Promise.all([accounts.reload(), transactions.reload()]))}>
      <AccountCard account={account} onPress={edit} />
      {typeof account.current_balance === "number" && account.current_balance < 0 && (
        <Banner text="More has gone out than this account held. Look for repeated transactions, or edit the opening balance." />
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {moves.map((move) => {
          const isBlocked = !account.is_active || (move.type !== "income" && account.is_locked);
          return (
            <Pressable
              key={move.type}
              accessibilityRole="button"
              accessibilityLabel={move.label}
              accessibilityState={{ disabled: isBlocked }}
              disabled={isBlocked}
              onPress={() => {
                tap();
                router.push({ pathname: "/add", params: { type: move.type, account: account.id } });
              }}
              style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 6, paddingVertical: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.tint : colors.surface, opacity: isBlocked ? 0.4 : 1 })}
            >
              <Ionicons name={move.icon} size={22} color={colors.tintText} />
              <Txt size={13} weight="semibold">{move.label}</Txt>
            </Pressable>
          );
        })}
      </View>
      {account.matures_on && (
        <View style={{ backgroundColor: colors.amberTint, borderRadius: 18, padding: 16, gap: 10 }}>
          <Txt size={14} weight="medium" color="amber">{account.is_locked ? `Locked until ${formatRecordDate(account.matures_on)}. Money can be added, but not taken out.` : `Term ended ${formatRecordDate(account.matures_on)}`}</Txt>
          <Progress label="Part of the term that has passed" value={(now.getTime() - start) / Math.max(1, end - start)} color={colors.amberBar} />
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {[
          { label: "In this month", amount: moneyIn, color: moneyIn > 0 ? colors.green : colors.muted, sign: moneyIn > 0 ? "+" : "" },
          { label: "Out this month", amount: moneyOut, color: moneyOut < 0 ? colors.text : colors.muted, sign: "" },
        ].map((item) => (
          <Card key={item.label} style={{ flex: 1 }}>
            <Txt size={13} color="muted">{item.label}</Txt>
            <Txt size={17} weight="semibold" numeric color={item.color} numberOfLines={1} adjustsFontSizeToFit>{item.sign}{formatAccountMoney(item.amount, account)}</Txt>
          </Card>
        ))}
      </View>
      <SectionTitle title="Transactions" />
      {shown.length > 0 ? (
        <Card padded={false}>
          {shown.map(({ transaction }, index) => (
            <TransactionRow key={transaction.id} first={index === 0} withDay transaction={transaction} account={account} accounts={accounts.data ?? []} categories={categories.data ?? []} />
          ))}
        </Card>
      ) : transactions.data ? (
        <Card padded={false}>
          <Empty icon="swap-horizontal" title="Nothing recorded yet" text="Money you add or spend here changes the balance." />
        </Card>
      ) : (
        <Loading />
      )}
      {more}
    </Screen>
  );
}
