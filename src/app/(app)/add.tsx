import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { DateInput, SelectField } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Banner, Button, Chip, FieldLabel, Input, Screen, tap, Txt } from "@/components/ui";
import { errorMessage, financialAccountsApi, transactionCategoriesApi, transactionsApi, type FinancialAccount, type Transaction } from "@/lib/api";
import { parseAmount, typedAmount } from "@/lib/amount";
import { describeAccount, formatAccountMoney } from "@/lib/accounts";
import { categoryEmoji } from "@/lib/category-icons";
import { typeOf, useAccounts, useCategories, useTransactions, type TransactionType } from "@/lib/data";
import { useAppStatus } from "@/lib/app-status";
import { localDateKey } from "@/lib/dates";
import { refreshQueries } from "@/lib/query";
import { goBack } from "@/lib/go-back";
import { useUser } from "@/lib/session";
import { fonts, useTheme } from "@/lib/theme";

const types: { id: TransactionType; label: string; sign: string }[] = [
  { id: "expense", label: "Money out", sign: "−" },
  { id: "income", label: "Money in", sign: "+" },
  { id: "transfer", label: "Transfer", sign: "" },
];
const VISIBLE_CATEGORIES = 7;

function currencyMark(account: FinancialAccount | undefined): string {
  return account?.currency?.symbol.trim() || account?.currency?.code || "";
}

/** A browser does not fit a field to its text, as a phone does. */
function webWidth(text: string) {
  return Platform.OS === "web" ? { width: Math.max(1, text.length) * 32 + 12, outlineWidth: 0 } : {};
}

/** Such as −$12.50, for the repeat buttons and the confirmation. */
function describeAmount(type: TransactionType, amount: number, account: FinancialAccount | undefined): string {
  const sign = types.find((item) => item.id === type)?.sign ?? "";
  return `${sign}${account ? formatAccountMoney(amount, account) : amount}`;
}

/** Fixed savings take money in, but let none out until their term ends. */
function canUse(account: FinancialAccount, type: TransactionType): boolean {
  return type === "income" || !account.is_locked;
}

export default function AddTransaction() {
  const start = useLocalSearchParams<{ type?: TransactionType; account?: string }>();
  const { colors, name: themeName } = useTheme();
  const user = useUser();
  const toast = useToast();
  const { import_enabled: importEnabled } = useAppStatus();
  const accountsQuery = useAccounts();
  const categoriesQuery = useCategories(user.id);
  const transactionsQuery = useTransactions(user.id);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [type, setType] = useState<TransactionType>(start.type ?? "expense");
  const [amount, setAmount] = useState("");
  const [chosenAccountId, setChosenAccountId] = useState<number | null>(start.account ? Number(start.account) : null);
  const [chosenDestinationId, setChosenDestinationId] = useState<number | null>(null);
  const [received, setReceived] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [allCategories, setAllCategories] = useState(false);
  const [description, setDescription] = useState("");
  const [today] = useState(() => localDateKey());
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const accounts = accountsQuery.data?.filter((item) => item.is_active);
  const latestFirst = [...(transactionsQuery.data ?? [])].sort((left, right) => right.id - left.id);
  const usable = (accounts ?? []).filter((item) => canUse(item, type));
  const lastId = latestFirst.find((transaction) => usable.some((item) => item.id === transaction.account_id))?.account_id;
  const account = usable.find((item) => item.id === (chosenAccountId ?? lastId)) ?? usable[0];
  const destinations = type === "transfer" ? (accounts ?? []).filter((item) => item.id !== account?.id) : [];
  const destination = destinations.length === 1 ? destinations[0] : destinations.find((item) => item.id === chosenDestinationId);
  const changesCurrency = Boolean(account && destination && account.currency_id !== destination.currency_id);
  const numericAmount = parseAmount(amount);
  const missing = account && type !== "income" && typeof account.current_balance === "number" ? Math.max(0, numericAmount - account.current_balance) : 0;
  const isTransferReady = type !== "transfer" || (Boolean(destination) && (!changesCurrency || parseAmount(received) > 0));
  const canSave = numericAmount > 0 && Number.isFinite(numericAmount) && Boolean(date) && Boolean(account) && isTransferReady && missing < 0.0001;

  const uses = new Map<number, number>();
  latestFirst.forEach(({ category_id: id }) => {
    if (id !== null) uses.set(id, (uses.get(id) ?? 0) + 1);
  });
  const categories = (categoriesQuery.data ?? [])
    .filter((category) => category.type === type)
    .sort((left, right) => (uses.get(right.id) ?? 0) - (uses.get(left.id) ?? 0));
  const shownCategories = allCategories ? categories : categories.filter((category, index) => index < VISIBLE_CATEGORIES || category.id === categoryId);

  const seen = new Set<string>();
  const recent = latestFirst
    .filter((transaction) => {
      const key = [typeOf(transaction), transaction.account_id, transaction.category_id, transaction.description, Number(transaction.amount)].join("|");
      const isUsable = !transaction.goal_contribution && !seen.has(key) && accounts?.some((item) => item.id === transaction.account_id);
      seen.add(key);
      return isUsable;
    })
    .slice(0, 4);

  function chooseType(nextType: TransactionType) {
    tap();
    setType(nextType);
    setCategoryId(null);
    setNewCategory(null);
    setAllCategories(false);
  }

  function repeat(transaction: Transaction) {
    setType(typeOf(transaction));
    setAmount(String(Number(transaction.amount)));
    setChosenAccountId(transaction.account_id);
    setChosenDestinationId(transaction.transfer_account_id);
    setReceived(transaction.transfer_amount ? String(Number(transaction.transfer_amount)) : "");
    setCategoryId(typeOf(transaction) === "transfer" ? null : transaction.category_id);
    setNewCategory(null);
    setDescription(transaction.description ?? "");
    setError(null);
    setAdded(null);
    amountRef.current?.blur();
  }

  /** Creates the category being typed, or finds the one that already has its name. */
  async function resolveCategory(): Promise<number | null> {
    const name = newCategory?.trim();
    if (!name) return categoryId;
    const existing = categories.find((category) => category.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const created = await transactionCategoriesApi.create({ user_id: user.id, name, type });
    categoriesQuery.update((current) => [...current, created]);
    return created.id;
  }

  async function save(addAnother: boolean) {
    if (!canSave || saving || !account) return;
    setSaving(true);
    setError(null);
    setAdded(null);
    try {
      const resolvedCategoryId = await resolveCategory();
      setCategoryId(resolvedCategoryId);
      setNewCategory(null);
      const transaction = await transactionsApi.create({
        user_id: user.id,
        account_id: account.id,
        category_id: resolvedCategoryId,
        amount: String(numericAmount),
        // Today keeps the exact time; another day is stored as a plain date.
        transaction_date: date === localDateKey() ? new Date().toISOString() : date,
        description: description.trim() || null,
        type,
        transfer_account_id: destination?.id ?? null,
        transfer_amount: changesCurrency ? String(parseAmount(received)) : null,
      });
      const summary = [describeAmount(type, numericAmount, account), description.trim()].filter(Boolean).join(" · ");
      if (addAnother) {
        // The next one is checked against what is left.
        const next = await financialAccountsApi.list().catch(() => null);
        if (next) accountsQuery.update(() => next);
        transactionsQuery.update((current) => [transaction, ...current]);
        setChosenAccountId(account.id);
        setAmount("");
        setReceived("");
        setDescription("");
        setAdded(summary);
        amountRef.current?.focus();
      } else {
        goBack();
        toast({
          text: `Added ${summary}`,
          action: {
            label: "Undo",
            onPress: () =>
              void transactionsApi
                .remove(transaction.id)
                .then(() => toast({ text: "Removed" }))
                .catch((caught: unknown) => toast({ text: errorMessage(caught, "Could not undo this.") }))
                .finally(refreshQueries),
          },
        });
      }
      refreshQueries();
    } catch (caught) {
      setError(errorMessage(caught, "Could not save this transaction. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  const openAccounts = () => router.replace({ pathname: "/records/[resource]/form", params: { resource: "accounts" } });
  const loadError = accountsQuery.error ?? categoriesQuery.error;
  const tone = { expense: colors.tintText, income: colors.green, transfer: colors.sky }[type];

  return (
    <Screen
      title="Add transaction"
      closes
      footer={
        <View style={{ gap: 10 }}>
          {error && <Banner text={error} />}
          {added && <Banner tone="success" text={`Added ${added}. Ready for the next one.`} />}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button label="Save + another" kind="secondary" disabled={!canSave || saving} onPress={() => void save(true)} />
            <Button label={canSave ? `Save ${describeAmount(type, numericAmount, account)}` : "Save"} disabled={!canSave} busy={saving} onPress={() => void save(false)} style={{ flex: 1 }} />
          </View>
        </View>
      }
    >
      <View style={{ flexDirection: "row", backgroundColor: colors.sunken, borderRadius: 14, padding: 4 }}>
        {types.map((item) => {
          const selected = item.id === type;
          return (
            <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => chooseType(item.id)} style={{ flex: 1, minHeight: 42, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: selected ? colors.surface : "transparent" }}>
              <Txt size={14} weight="semibold" color={selected ? tone : "muted"}>{item.label}</Txt>
            </Pressable>
          );
        })}
      </View>

      <Pressable accessible={false} onPress={() => amountRef.current?.focus()} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 6 }}>
        <Txt size={26} weight="semibold" color="muted" numberOfLines={1} style={{ flexShrink: 0 }}>{types.find((item) => item.id === type)?.sign}{currencyMark(account)}</Txt>
        <TextInput
          ref={amountRef}
          value={amount}
          autoFocus
          accessibilityLabel="Amount"
          placeholder="0"
          placeholderTextColor={colors.strongBorder}
          selectionColor={colors.primary}
          keyboardAppearance={themeName}
          keyboardType="decimal-pad"
          maxLength={14}
          maxFontSizeMultiplier={1.1}
          onChangeText={(next) => {
            setAmount(typedAmount(amount, next) ?? amount);
          }}
          style={{ fontFamily: fonts.semibold, fontSize: 50, letterSpacing: -1, color: colors.text, minWidth: 40, padding: 0, fontVariant: ["tabular-nums"], ...webWidth(amount) }}
        />
      </Pressable>

      {loadError && <Banner text={loadError} action={{ label: "Try again", onPress: () => void Promise.all([accountsQuery.reload(), categoriesQuery.reload()]) }} />}

      {importEnabled && <Button label="Upload receipt photo" icon="images-outline" kind="secondary" onPress={() => router.replace("/scan")} />}

      {recent.length > 0 && (
        <View style={{ gap: 8 }}>
          <Txt size={13} weight="medium" color="muted">Repeat a recent one</Txt>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {recent.map((transaction) => {
              const what = transaction.description || categoriesQuery.data?.find((category) => category.id === transaction.category_id)?.name || types.find((item) => item.id === typeOf(transaction))!.label;
              const used = accounts?.find((item) => item.id === transaction.account_id);
              return <Chip key={transaction.id} label={`${what.length > 18 ? `${what.slice(0, 17)}…` : what}  ${describeAmount(typeOf(transaction), Number(transaction.amount), used)}`} onPress={() => repeat(transaction)} />;
            })}
          </ScrollView>
        </View>
      )}

      {type !== "transfer" && (
        <View style={{ gap: 8 }}>
          <Txt size={13} weight="medium" color="muted">Category</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {shownCategories.map((category) => {
              const selected = newCategory === null && category.id === categoryId;
              return (
                <Chip
                  key={category.id}
                  label={category.name}
                  emoji={categoryEmoji(category.icon)}
                  selected={selected}
                  onPress={() => {
                    setNewCategory(null);
                    setCategoryId(selected ? null : category.id);
                  }}
                />
              );
            })}
            {categories.length > shownCategories.length && <Chip label={`${categories.length - shownCategories.length} more`} onPress={() => setAllCategories(true)} />}
            {newCategory === null && <Chip label="New" icon="add" onPress={() => setNewCategory("")} />}
          </View>
          {newCategory !== null && (
            <Input autoFocus value={newCategory} maxLength={100} accessibilityLabel="New category name" placeholder="Category name" onChangeText={setNewCategory} onBlur={() => !newCategory.trim() && setNewCategory(null)} />
          )}
        </View>
      )}

      <Input value={description} maxLength={255} onChangeText={setDescription} accessibilityLabel="Description, optional" placeholder="What was it for? (optional)" />

      <FieldLabel label={type === "transfer" ? "From" : "Account"} required>
        <SelectField
          label={type === "transfer" ? "From" : "Account"}
          required
          value={account?.id ?? null}
          placeholder={accounts?.length === 0 ? "No accounts yet" : "Choose account"}
          choices={accounts?.map((item) => ({ value: item.id, label: item.name, detail: describeAccount(item) }))}
          isDisabled={(choice) => !canUse(accounts!.find((item) => item.id === choice.value)!, type)}
          onChange={(value) => setChosenAccountId(Number(value))}
        />
      </FieldLabel>
      {type === "transfer" && (
        <FieldLabel label="To" required>
          <SelectField
            label="To"
            required
            value={destination?.id ?? null}
            placeholder={destinations.length ? "Choose account" : "No other account"}
            choices={destinations.map((item) => ({ value: item.id, label: item.name, detail: item.currency?.code }))}
            onChange={(value) => setChosenDestinationId(Number(value))}
          />
        </FieldLabel>
      )}
      {changesCurrency && (
        <FieldLabel label={`Received (${destination?.currency?.code})`} required hint="The two accounts use different currencies.">
          <Input value={received} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Amount received" onChangeText={(next) => setReceived(typedAmount(received, next) ?? received)} />
        </FieldLabel>
      )}
      <FieldLabel label="Date" required>
        <DateInput label="Date" required max={today} value={date} onChange={setDate} />
      </FieldLabel>

      {account &&
        (missing > 0 ? (
          <Banner tone="warning" text={`Not enough money. ${account.name} has ${formatAccountMoney(account.current_balance ?? 0, account)}.`} />
        ) : (
          <Txt size={14} color="muted">{type === "income" ? `This is added to ${account.name}.` : `${account.name}: ${describeAccount(account)}`}</Txt>
        ))}
      {accounts && accounts.length > 0 && !account && <Banner tone="warning" text="All your accounts are fixed savings, so no money can be taken out yet." />}
      {type === "transfer" && accounts?.length === 1 && <Banner tone="warning" text="A transfer needs a second account." action={{ label: "Add an account", onPress: openAccounts }} />}
      {accounts?.length === 0 && <Banner tone="warning" text="You need an account first." action={{ label: "Add an account", onPress: openAccounts }} />}
    </Screen>
  );
}
