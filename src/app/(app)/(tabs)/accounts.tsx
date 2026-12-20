import { router } from "expo-router";
import { View } from "react-native";
import { AccountCard } from "@/components/account-card";
import { Money } from "@/components/money";
import { useShowMore } from "@/components/show-more";
import { Banner, Button, Card, Empty, IconButton, Loading, Screen, Txt } from "@/components/ui";
import { currencyTotals, useAccounts } from "@/lib/data";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

const add = () => router.push({ pathname: "/records/[resource]/form", params: { resource: "accounts" } });

export default function AccountsScreen() {
  const { colors } = useTheme();
  const user = useUser();
  const { data, error, loading, reload } = useAccounts();
  const totals = currencyTotals(data ?? [], user.settings?.default_currency_id);
  // Accounts that are no longer used go to the end.
  const accounts = [...(data ?? [])].sort((left, right) => Number(right.is_active) - Number(left.is_active));
  const { shown, more } = useShowMore(accounts);
  return (
    <Screen title="Accounts" back={false} right={<IconButton icon="add" label="Add account" color="tintText" background={colors.tint} onPress={add} />} refreshing={loading} onRefresh={reload}>
      {error && <Banner text={error} action={{ label: "Try again", onPress: () => void reload() }} />}
      {totals.length > 0 && (
        <Card style={{ gap: 12 }}>
          {totals.map((total, index) => (
            <View key={total.account.currency_id} style={index > 0 && { borderTopWidth: 1, borderTopColor: colors.sunken, paddingTop: 12 }}>
              <Txt size={13} color="muted">Total in {total.account.currency?.code} · {total.count} {total.count === 1 ? "account" : "accounts"}</Txt>
              <Money amount={total.amount} account={total.account} size={index === 0 ? 30 : 22} color={total.amount < 0 ? colors.red : "text"} />
            </View>
          ))}
        </Card>
      )}
      {shown.map((account) => (
        <AccountCard key={account.id} account={account} />
      ))}
      {more}
      {data?.length === 0 && (
        <Card padded={false}>
          <Empty icon="wallet" title="No accounts yet" text="Add your cash, bank or savings account. Every transaction then changes its balance." action={{ label: "Add account", onPress: add }} />
        </Card>
      )}
      {!data && !error && <Loading />}
      {accounts.length > 1 && <Button label="Transfer between accounts" icon="swap-horizontal" kind="secondary" onPress={() => router.push({ pathname: "/add", params: { type: "transfer" } })} />}
    </Screen>
  );
}
