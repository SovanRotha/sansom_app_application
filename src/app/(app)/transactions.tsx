import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SelectField } from "@/components/pickers";
import { useShowMore } from "@/components/show-more";
import { TransactionRow } from "@/components/transaction-row";
import { Banner, Button, Card, Chip, Empty, IconButton, Input, Loading, Screen, Txt } from "@/components/ui";
import { formatAccountMoney } from "@/lib/accounts";
import { typeOf, useAccounts, useCategories, useTransactions, type TransactionType } from "@/lib/data";
import { useAppStatus } from "@/lib/app-status";
import { localDateKey, parseRecordDate } from "@/lib/dates";
import { shareTransactions } from "@/lib/export-csv";
import { dayTitle } from "@/lib/format";
import { useUser } from "@/lib/session";
import type { FinancialAccount, Transaction } from "@/lib/api";

const filters: { value: TransactionType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "expense", label: "Money out" },
  { value: "income", label: "Money in" },
  { value: "transfer", label: "Transfers" },
];

/** What a day adds up to in each currency, without transfers. */
function dayTotal(transactions: Transaction[], accounts: FinancialAccount[]): string {
  const totals = new Map<number, { account: FinancialAccount; amount: number }>();
  transactions.forEach((transaction) => {
    const type = typeOf(transaction);
    const account = accounts.find((item) => item.id === transaction.account_id);
    if (!account || type === "transfer") return;
    const total = totals.get(account.currency_id) ?? { account, amount: 0 };
    total.amount += Number(transaction.amount) * (type === "income" ? 1 : -1);
    totals.set(account.currency_id, total);
  });
  return [...totals.values()].map(({ account, amount }) => `${amount > 0 ? "+" : ""}${formatAccountMoney(amount, account)}`).join("  ");
}

export default function TransactionsScreen() {
  const user = useUser();
  const transactions = useTransactions(user.id);
  const { import_enabled: importEnabled } = useAppStatus();
  const accounts = useAccounts();
  const categories = useCategories(user.id);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<TransactionType | "all">("all");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const query = search.trim().toLowerCase();
  const found = (transactions.data ?? []).filter((transaction) => {
    if (type !== "all" && typeOf(transaction) !== type) return false;
    if (accountId !== null && transaction.account_id !== accountId && transaction.transfer_account_id !== accountId) return false;
    if (!query) return true;
    const category = categories.data?.find((item) => item.id === transaction.category_id)?.name ?? "";
    const account = accounts.data?.find((item) => item.id === transaction.account_id)?.name ?? "";
    return [transaction.description, transaction.notes, category, account, Number(transaction.amount)].join(" ").toLowerCase().includes(query);
  });
  const { shown, more, reset } = useShowMore(found);
  const days = new Map<string, Transaction[]>();
  shown.forEach((transaction) => {
    const key = localDateKey(parseRecordDate(transaction.transaction_date));
    days.set(key, [...(days.get(key) ?? []), transaction]);
  });
  const isFiltered = Boolean(query) || type !== "all" || accountId !== null;

  function exportCsv() {
    setExportError(null);
    shareTransactions(found, accounts.data ?? [], categories.data ?? []).catch(() => setExportError("The file could not be shared from this phone."));
  }

  return (
    <Screen
      title="Transactions"
      right={
        <>
          {importEnabled && <IconButton icon="cloud-upload-outline" label="Upload receipt" onPress={() => router.push("/scan")} />}
          <IconButton icon="share-outline" label="Export CSV" onPress={exportCsv} />
        </>
      }
      refreshing={transactions.loading}
      onRefresh={async () => void (await Promise.all([transactions.reload(), accounts.reload(), categories.reload()]))}
    >
      <Input value={search} onChangeText={(text) => { setSearch(text); reset(); }} placeholder="Search by name, category or amount" accessibilityLabel="Search transactions" autoCorrect={false} clearButtonMode="while-editing" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {filters.map((filter) => (
          <Chip key={filter.value} label={filter.label} selected={type === filter.value} onPress={() => { setType(filter.value); reset(); }} />
        ))}
      </ScrollView>
      {(accounts.data?.length ?? 0) > 1 && (
        <SelectField label="Account" value={accountId} emptyLabel="All accounts" placeholder="All accounts" choices={accounts.data?.map((item) => ({ value: item.id, label: item.name, detail: item.currency?.code }))} onChange={(value) => { setAccountId(value === null ? null : Number(value)); reset(); }} />
      )}
      {(exportError || transactions.error) && <Banner text={(exportError ?? transactions.error)!} />}
      {!transactions.data && !transactions.error && <Loading />}
      {[...days].map(([key, items]) => (
        <View key={key} style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingHorizontal: 4 }}>
            <Txt size={14} weight="semibold" color="secondary">{dayTitle(parseRecordDate(key))}</Txt>
            <Txt size={13} color="muted" numeric numberOfLines={1} style={{ flexShrink: 1 }}>{dayTotal(found.filter((item) => localDateKey(parseRecordDate(item.transaction_date)) === key), accounts.data ?? [])}</Txt>
          </View>
          <Card padded={false}>
            {items.map((transaction, index) => (
              <TransactionRow key={transaction.id} first={index === 0} transaction={transaction} accounts={accounts.data ?? []} categories={categories.data ?? []} />
            ))}
          </Card>
        </View>
      ))}
      {more}
      {transactions.data && found.length === 0 && (
        <Card padded={false}>
          {isFiltered ? (
            <Empty icon="search" title="Nothing found" text="Try another word or filter." />
          ) : (
            <Empty icon="swap-horizontal" title="Nothing recorded yet" text="Add what you spend or receive, or upload a bank receipt." />
          )}
        </Card>
      )}
      <Button label="Add transaction" icon="add" onPress={() => router.push("/add")} />
    </Screen>
  );
}
