import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Robot } from "@/components/brand";
import { DateInput, SelectField, TimeInput } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Banner, Button, Card, Chip, FieldLabel, Input, Screen, Segmented, tap, Txt, type IconName } from "@/components/ui";
import { errorMessage, transactionCategoriesApi } from "@/lib/api";
import type { UploadFile } from "@/lib/api/client";
import { bankTransactionImportsApi, type BankImportPreview, type BankImportTransaction } from "@/lib/api/transactions";
import { describeAccount } from "@/lib/accounts";
import { parseAmount, typedAmount } from "@/lib/amount";
import { confirm } from "@/lib/confirm";
import { useAccounts, useCategories, useTransactions } from "@/lib/data";
import { fromLocalInput, localDateKey } from "@/lib/dates";
import { FileError, pickFile } from "@/lib/pick-file";
import { PermissionError, pickImage } from "@/lib/pick-image";
import { refreshQueries } from "@/lib/query";
import { useReceiptReader } from "@/lib/receipt-text";
import { goBack } from "@/lib/go-back";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** "Other" means that nothing more specific was recognised. */
function hasSuggestion({ category_suggestion }: BankImportTransaction): boolean {
  return Boolean(category_suggestion) && category_suggestion?.toLowerCase() !== "other";
}

function isComplete({ amount, transaction_date, currency_code }: BankImportTransaction): boolean {
  return Number(amount) > 0 && Boolean(transaction_date) && /^[A-Z]{3}$/.test(currency_code ?? "");
}

export default function ScanScreen() {
  const { colors } = useTheme();
  const user = useUser();
  const toast = useToast();
  const accountsQuery = useAccounts();
  const categoriesQuery = useCategories(user.id);
  const transactionsQuery = useTransactions(user.id);
  const { read, reader } = useReceiptReader();
  const [file, setFile] = useState<UploadFile | null>(null);
  const [chosenAccountId, setChosenAccountId] = useState<number | null>(null);
  const [importId, setImportId] = useState<number | null>(null);
  const [rows, setRows] = useState<BankImportPreview[]>([]);
  const [busy, setBusy] = useState<"reading" | "checking" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accounts = accountsQuery.data?.filter((account) => account.is_active);
  // Receipts are mostly payments, so start with the account last spent from.
  const lastId = [...(transactionsQuery.data ?? [])].sort((left, right) => right.id - left.id).find((item) => item.type === "expense" && accounts?.some((account) => account.id === item.account_id))?.account_id;
  const accountId = chosenAccountId ?? lastId ?? accounts?.[0]?.id ?? null;
  const incomplete = rows.filter(({ transaction }) => !isComplete(transaction)).length;

  async function choose(source: "camera" | "library" | "file") {
    tap();
    setError(null);
    try {
      const chosen = source === "file" ? await pickFile() : await pickImage(source);
      if (!chosen) return;
      setFile(chosen);
      // Choosing a file is enough: it is read right away.
      if (accountId) void analyze(chosen, accountId);
    } catch (caught) {
      setError(caught instanceof PermissionError || caught instanceof FileError ? caught.message : "This file could not be opened.");
    }
  }

  async function analyze(file: UploadFile, accountId: number) {
    // The entries belong to this account, also when the suggested one changes.
    setChosenAccountId(accountId);
    setError(null);
    setBusy("reading");
    try {
      const text = await read(file);
      setBusy("checking");
      const { data } = await bankTransactionImportsApi.analyze(file, accountId, text);
      setImportId(data.import.id);
      setRows(
        data.transactions.map((row) => ({
          ...row,
          transaction: {
            ...row.transaction,
            category_id: categoriesQuery.data?.find((category) => category.type === row.transaction.type && category.name.toLowerCase() === row.transaction.category_suggestion?.toLowerCase())?.id ?? null,
          },
        })),
      );
    } catch (caught) {
      setError(errorMessage(caught, "Could not read this bank file."));
    } finally {
      setBusy(null);
    }
  }

  async function commit() {
    if (!importId || incomplete > 0) return;
    setBusy("saving");
    setError(null);
    try {
      const { data } = await bankTransactionImportsApi.commit(
        importId,
        rows.map(({ id, transaction }) => ({ id, ...transaction, amount: Number(transaction.amount), transaction_date: transaction.transaction_date && fromLocalInput(transaction.transaction_date) })),
      );
      refreshQueries();
      goBack();
      toast({ text: `${data.imported_count} ${data.imported_count === 1 ? "transaction" : "transactions"} added` });
    } catch (caught) {
      setError(errorMessage(caught, "Could not record these transactions."));
      setBusy(null);
    }
  }

  function updateRow(id: number, values: Partial<BankImportTransaction>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, transaction: { ...row.transaction, ...values } } : row)));
  }

  async function createCategory(id: number, name: string, type: BankImportTransaction["type"]) {
    const category = await transactionCategoriesApi.create({ user_id: user.id, name, type });
    categoriesQuery.update((current) => [...current, category]);
    updateRow(id, { category_id: category.id });
  }

  function startAgain() {
    setFile(null);
    setImportId(null);
    setRows([]);
    setError(null);
  }

  const choices: { source: "camera" | "library"; label: string; icon: IconName }[] = [
    { source: "library", label: "Upload photo", icon: "images" },
    { source: "camera", label: "Take photo", icon: "camera" },
  ];

  return (
    <Screen
      title={importId ? "Check the details" : "Upload receipt"}
      closes
      footer={(importId || file || error) && (
        <View style={{ gap: 10 }}>
          {error && <Banner text={error} />}
          {importId ? (
            <>
              {incomplete > 0 && <Txt size={14} color="muted">{incomplete === 1 ? "One entry still needs" : `${incomplete} entries still need`} an amount, currency, or date.</Txt>}
              <Button label={`Record ${rows.length} ${rows.length === 1 ? "transaction" : "transactions"}`} busy={busy === "saving"} disabled={rows.length === 0 || incomplete > 0} onPress={() => void commit()} />
            </>
          ) : (
            file && <Button label={busy ? "Analyzing…" : "Analyze again"} icon="sparkles" busy={busy !== null} disabled={!accountId} onPress={() => accountId && void analyze(file, accountId)} />
          )}
        </View>
      )}
    >
      {reader}
      {!importId ? (
        <>
          <Txt color="secondary">Choose a photo of your bank receipt. It is analyzed right away, and you check the details before anything is saved.</Txt>
          <FieldLabel label="Bank account" required hint="The account this money went in or out of.">
            <SelectField label="Bank account" required value={accountId} placeholder={accounts?.length === 0 ? "No accounts yet" : "Choose account"} choices={accounts?.map((account) => ({ value: account.id, label: account.name, detail: describeAccount(account) }))} onChange={(value) => busy === null && setChosenAccountId(Number(value))} />
          </FieldLabel>
          {accounts?.length === 0 && <Banner tone="warning" text="You need an account first." action={{ label: "Add an account", onPress: () => router.replace({ pathname: "/records/[resource]/form", params: { resource: "accounts" } }) }} />}
          {accountsQuery.error && <Banner text={accountsQuery.error} action={{ label: "Try again", onPress: () => void accountsQuery.reload() }} />}
          <View style={{ flexDirection: "row", gap: 10 }}>
            {choices.map((choice) => (
              <Pressable key={choice.source} accessibilityRole="button" accessibilityLabel={choice.label} disabled={busy !== null || !accountId} onPress={() => void choose(choice.source)} style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 8, paddingVertical: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.tint : colors.surface, opacity: busy || !accountId ? 0.5 : 1 })}>
                <Ionicons name={choice.icon} size={26} color={colors.tintText} />
                <Txt size={14} weight="semibold">{choice.label}</Txt>
              </Pressable>
            ))}
          </View>
          {file && (
            <Card style={{ gap: 12 }}>
              {file.type.startsWith("image/") ? (
                <View>
                  <Image accessibilityLabel="The chosen photo" source={file.uri} contentFit="contain" style={{ width: "100%", height: 300, borderRadius: 14, backgroundColor: colors.sunken }} />
                  {busy && (
                    <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: 14, backgroundColor: "rgba(15,23,42,0.6)", alignItems: "center", justifyContent: "center", gap: 10 }}>
                      <ActivityIndicator color="#ffffff" />
                      <Txt weight="semibold" color="#ffffff">{busy === "reading" ? "Reading the photo on your phone…" : "Finding the transaction…"}</Txt>
                    </View>
                  )}
                </View>
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Ionicons name="document-text" size={24} color={colors.tintText} />
                  <Txt weight="medium" style={{ flex: 1 }} numberOfLines={2}>{file.name}</Txt>
                  {busy && <ActivityIndicator color={colors.primary} />}
                </View>
              )}
            </Card>
          )}
          <Button label="Upload a CSV statement instead" kind="quiet" disabled={busy !== null || !accountId} onPress={() => void choose("file")} />
        </>
      ) : (
        <>
          {rows.length > 0 && (
            <Txt color="secondary">
              {rows.length === 1 ? "1 transaction" : `${rows.length} transactions`} found for {accounts?.find((account) => account.id === accountId)?.name}. Check {rows.length === 1 ? "it" : "each one"}, then record.
            </Txt>
          )}
          {rows.map(({ id, transaction }, index) => (
            <ImportRow
              key={id}
              title={rows.length > 1 ? `Entry ${index + 1} of ${rows.length}` : null}
              transaction={transaction}
              categories={(categoriesQuery.data ?? []).filter((category) => category.type === transaction.type).map((category) => ({ value: category.id, label: category.name }))}
              onChange={(values) => updateRow(id, values)}
              onCreateCategory={(name) => createCategory(id, name, transaction.type)}
            />
          ))}
          {rows.length === 0 && <Banner tone="warning" text="No transactions were found in this file." />}
          <Button label="Start again" kind="quiet" disabled={busy !== null} onPress={() => confirm("Start again?", "What was read is not saved.", "Start again", startAgain)} />
        </>
      )}
    </Screen>
  );
}

function ImportRow({ title, transaction, categories, onChange, onCreateCategory }: { title: string | null; transaction: BankImportTransaction; categories: { value: number; label: string }[]; onChange: (values: Partial<BankImportTransaction>) => void; onCreateCategory: (name: string) => Promise<void> }) {
  const [amount, setAmount] = useState(transaction.amount ? String(transaction.amount) : "");
  const [creating, setCreating] = useState(false);
  /** The name of a new category while it is typed. */
  const [draft, setDraft] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const day = transaction.transaction_date?.slice(0, 10) ?? "";
  const time = transaction.transaction_date?.slice(11, 16) ?? "";
  const suggestion = hasSuggestion(transaction) ? transaction.category_suggestion! : null;
  const isKnown = categories.some((category) => category.label.toLowerCase() === suggestion?.toLowerCase());

  function addCategory(name: string) {
    const existing = categories.find((category) => category.label.toLowerCase() === name.trim().toLowerCase());
    if (!name.trim() || creating) return;
    if (existing) {
      onChange({ category_id: existing.value });
      setDraft(null);
      return;
    }
    setCreating(true);
    setCategoryError(null);
    onCreateCategory(name.trim())
      .then(() => setDraft(null))
      .catch((caught: unknown) => setCategoryError(errorMessage(caught, "Could not add this category.")))
      .finally(() => setCreating(false));
  }

  return (
    <Card style={{ gap: 14 }}>
      {title && <Txt weight="semibold">{title}</Txt>}
      {(suggestion || transaction.ai_note) && (
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Robot size={34} />
          <View style={{ flex: 1 }}>
            <Txt size={14} weight="semibold">AI analysis: {suggestion ?? "Other"}</Txt>
            {transaction.ai_note && <Txt size={14} color="secondary">{transaction.ai_note}</Txt>}
          </View>
        </View>
      )}
      <Segmented value={transaction.type} onChange={(type) => type !== transaction.type && onChange({ type, category_id: null })} options={[{ value: "expense", label: "Money out" }, { value: "income", label: "Money in" }]} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 2 }}>
          <FieldLabel label="Amount" required>
            <Input
              value={amount}
              keyboardType="decimal-pad"
              accessibilityLabel="Amount"
              placeholder="0"
              onChangeText={(next) => {
                const text = typedAmount(amount, next);
                if (text === null) return;
                setAmount(text);
                onChange({ amount: parseAmount(text) });
              }}
            />
          </FieldLabel>
        </View>
        <View style={{ flex: 1 }}>
          <FieldLabel label="Currency" required>
            <Input value={transaction.currency_code ?? ""} maxLength={3} autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Currency" placeholder="KHR" onChangeText={(text) => onChange({ currency_code: text.toUpperCase() })} />
          </FieldLabel>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 3 }}>
          <FieldLabel label="Date" required>
            <DateInput label="Date" required value={day} onChange={(next) => onChange({ transaction_date: time ? `${next}T${time}` : next })} />
          </FieldLabel>
        </View>
        <View style={{ flex: 2 }}>
          <FieldLabel label="Time">
            <TimeInput label="Time, optional" value={time} onChange={(next) => onChange({ transaction_date: next ? `${day || localDateKey()}T${next}` : day || null })} />
          </FieldLabel>
        </View>
      </View>
      <FieldLabel label="Category">
        <SelectField label="Category" value={transaction.category_id ?? null} emptyLabel="No category" placeholder="Choose category" choices={categories} onChange={(value) => onChange({ category_id: value === null ? null : Number(value) })} />
        {draft === null ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {suggestion && !isKnown && <Chip icon="add" label={creating ? "Adding…" : `Add “${suggestion}”`} onPress={() => addCategory(suggestion)} />}
            <Chip icon="add" label="New category" onPress={() => setDraft("")} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Input autoFocus value={draft} maxLength={100} placeholder="Category name" accessibilityLabel="New category name" onChangeText={setDraft} onSubmitEditing={() => addCategory(draft)} style={{ flex: 1 }} />
            <Button label={draft.trim() ? "Add" : "Cancel"} kind="secondary" busy={creating} onPress={() => (draft.trim() ? addCategory(draft) : setDraft(null))} />
          </View>
        )}
        {categoryError && <Txt size={13} color="red">{categoryError}</Txt>}
      </FieldLabel>
      <FieldLabel label="Description">
        <Input value={transaction.description ?? ""} maxLength={255} accessibilityLabel="Description" onChangeText={(description) => onChange({ description })} />
      </FieldLabel>
      <FieldLabel label="Bank reference">
        <Input value={transaction.reference ?? ""} maxLength={100} accessibilityLabel="Bank reference" onChangeText={(reference) => onChange({ reference })} />
      </FieldLabel>
    </Card>
  );
}
