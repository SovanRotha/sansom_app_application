import {
  attachmentsApi,
  billRemindersApi,
  budgetCategoriesApi,
  budgetsApi,
  currenciesApi,
  financialAccountsApi,
  financialAccountTypesApi,
  financialInstitutionsApi,
  goalContributionsApi,
  goalsApi,
  importedTransactionsApi,
  recurringTransactionsApi,
  transactionCategoriesApi,
  transactionImportsApi,
  transactionsApi,
  transactionTagAssignmentsApi,
  transactionTagsApi,
  type Currency,
} from "./api";
import type { UploadFile } from "./api/client";
import type { ResourceApi } from "./api/resource";
import { describeAccount } from "./accounts";
import { categoryEmoji, categoryIcons } from "./category-icons";
import { currencyNames } from "./currency-names";
import { formatRecordDate, localDateKey } from "./dates";
import { formatNumber } from "./format";
import type { Choice } from "@/components/pickers";
import type { IconName } from "@/components/ui";
import type { Feature } from "./features";

type ResourceChoice = Choice;

export type ResourceField = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "datetime-local" | "boolean" | "textarea" | "image" | "color" | "select";
  required?: boolean;
  hideOnCreate?: boolean;
  hideInForm?: boolean;
  hideOnEdit?: boolean;
  hideInTable?: boolean;
  /** Only part of the form while another field has this value. */
  showWhen?: { field: string; value: string };
  hint?: string;
  /** Names the empty choice when leaving it empty means something. */
  emptyLabel?: string;
  defaultValue?: string | number | boolean | null;
  defaultValueFactory?: () => string | number | boolean | null;
  placeholder?: string;
  optionsLoader?: (ownerId: number) => Promise<ResourceChoice[]>;
};

export type RecordRow = Record<string, unknown> & { id: number };

type Description = { title: string; subtitle?: string; value?: string; emoji?: string | null; color?: string | null; done?: boolean };

export type RecordResource = {
  title: string;
  /** Names one record, such as "budget". */
  one: string;
  description: string;
  /** Screens that show the same records share what was loaded. */
  key: string;
  fields: ResourceField[];
  ownerScoped?: boolean;
  icon: IconName;
  tone: Feature["tone"];
  /** `label` gives the name behind a chosen record, such as the currency. */
  describe: (row: RecordRow, label: (field: string) => string) => Description;
  list: () => Promise<RecordRow[]>;
  create: (input: Record<string, unknown>) => Promise<RecordRow>;
  update: (id: number, input: Record<string, unknown>) => Promise<unknown>;
  remove: (id: number) => Promise<void>;
  uploadImage?: (id: number, file: UploadFile) => Promise<unknown>;
  removeImage?: (id: number) => Promise<unknown>;
};

function makeOptionsLoader<T extends { id: number }>(
  load: () => Promise<T[]>,
  label: (record: T) => string,
  ownerScoped = false,
  metadata?: (record: T) => Record<string, unknown>,
): (ownerId: number) => Promise<ResourceChoice[]> {
  return async (ownerId) =>
    (await load())
      .filter((record) => {
        if (!ownerScoped) return true;
        const scopedRecord = record as T & { user_id?: number; is_system?: boolean };
        return scopedRecord.user_id === ownerId || scopedRecord.is_system === true;
      })
      .map((record) => {
        const details = metadata?.(record);
        return {
          value: record.id,
          label: label(record),
          detail: typeof details?.detail === "string" ? details.detail : undefined,
          metadata: details,
        };
      });
}

function makeStaticOptions(choices: [string, string][]): (ownerId: number) => Promise<ResourceChoice[]> {
  return async () => choices.map(([value, label]) => ({ value, label }));
}

function currencyCodeOrName(currency: Pick<Currency, "code" | "name">): string {
  const code = currency.code.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : currency.name.trim() || "Unknown currency";
}

/** Real currency codes only, so a country code such as KHM cannot be entered for KHR. */
async function currencyCodeOptions(): Promise<ResourceChoice[]> {
  return Object.entries(currencyNames).map(([code, name]) => ({ value: code, label: `${code} — ${name}` }));
}

const currencyOptions = makeOptionsLoader(currenciesApi.list, (currency) => {
  const label = currencyCodeOrName(currency);
  return label === currency.name ? label : `${label} — ${currency.name}`;
});
const institutionOptions = makeOptionsLoader(
  financialInstitutionsApi.list,
  (institution) => institution.name,
);
/** Picking this adds a bank with the name typed below, when the account is saved. */
const NEW_BANK = "new";
async function bankChoices(ownerId: number): Promise<ResourceChoice[]> {
  return [...(await institutionOptions(ownerId)), { value: NEW_BANK, label: "+ Add a new bank" }];
}
/** The person's own currencies first, then every other real one. One they do not have yet is added when the account is saved. */
async function accountCurrencyChoices(): Promise<ResourceChoice[]> {
  const own = (await currenciesApi.list())
    .map((currency) => ({ value: currency.code.trim().toUpperCase(), label: `${currency.code.trim().toUpperCase()} — ${currency.name}` }))
    .filter((choice) => /^[A-Z]{3}$/.test(choice.value));
  const owned = new Set(own.map((choice) => choice.value));
  return [...own, ...(await currencyCodeOptions()).filter((choice) => !owned.has(String(choice.value)))];
}
const accountOptions = makeOptionsLoader(
  financialAccountsApi.list,
  (account) =>
    `${account.name} (${account.currency ? currencyCodeOrName(account.currency) : "currency unavailable"})`,
  false,
  (account) => ({ currency_id: account.currency_id, detail: describeAccount(account) }),
);
const categoryOptions = makeOptionsLoader(
  transactionCategoriesApi.list,
  (category) => `${category.name} · ${category.type}`,
  true,
  (category) => ({ name: category.name, type: category.type }),
);
const tagOptions = makeOptionsLoader(
  transactionTagsApi.list,
  (tag) => tag.name,
  true,
);
const transactionOptions = makeOptionsLoader(
  transactionsApi.list,
  (transaction) =>
    `${formatRecordDate(transaction.transaction_date)} · ${transaction.description || transaction.type} · ${formatNumber(Number(transaction.amount))}`,
  true,
);
const recurringOptions = makeOptionsLoader(
  recurringTransactionsApi.list,
  (transaction) =>
    `${transaction.description || transaction.type} · ${transaction.frequency}`,
  true,
);
const importOptions = makeOptionsLoader(
  transactionImportsApi.list,
  (transactionImport) =>
    `${transactionImport.file_name} · ${transactionImport.status}`,
  true,
);
const budgetOptions = makeOptionsLoader(
  budgetsApi.list,
  (budget) => budget.name,
  true,
);
const goalOptions = makeOptionsLoader(goalsApi.list, (goal) => goal.name, true);
const categoryTypeOptions = makeStaticOptions([
  ["expense", "Expense"],
  ["income", "Income"],
]);
const transactionTypeOptions = makeStaticOptions([
  ["expense", "Expense"],
  ["income", "Income"],
  ["transfer", "Transfer"],
]);
const termUnitOptions = makeStaticOptions([
  ["month", "Months"],
  ["year", "Years"],
]);
const frequencyOptions = makeStaticOptions([
  ["daily", "Daily"],
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["quarterly", "Quarterly"],
  ["yearly", "Yearly"],
]);
const importFileTypeOptions = makeStaticOptions([
  ["csv", "CSV"],
  ["xlsx", "Excel workbook (XLSX)"],
]);
const importStatusOptions = makeStaticOptions([
  ["pending", "Pending"],
  ["processing", "Processing"],
  ["completed", "Completed"],
  ["failed", "Failed"],
]);
const importedRowStatusOptions = makeStaticOptions([
  ["pending", "Pending"],
  ["imported", "Imported"],
  ["skipped", "Skipped"],
  ["failed", "Failed"],
]);
const budgetPeriodOptions = makeStaticOptions([
  ["weekly", "Weekly"],
  ["monthly", "Monthly"],
  ["quarterly", "Quarterly"],
  ["yearly", "Yearly"],
]);
const goalReminderOptions = makeStaticOptions([
  ["milestones", "Normal: milestones and days left"],
  ["daily", "Every day until I save"],
]);
const goalStatusOptions = makeStaticOptions([
  ["active", "Active"],
  ["completed", "Completed"],
  ["paused", "Paused"],
]);
const attachmentTypeOptions = makeStaticOptions([
  ["image/jpeg", "JPEG image"],
  ["image/png", "PNG image"],
  ["image/webp", "WebP image"],
  ["application/pdf", "PDF document"],
  ["text/csv", "CSV file"],
]);
const categoryIconOptions = makeStaticOptions(categoryIcons);

const resourceFields = {
  currency: [
    { name: "code", label: "Currency code", type: "select", required: true, optionsLoader: currencyCodeOptions },
    { name: "name", label: "Name", required: true, placeholder: "US Dollar" },
    { name: "symbol", label: "Symbol", required: true, placeholder: "$" },
    { name: "decimal_places", label: "Decimal places", type: "number", required: true, defaultValue: 2, placeholder: "2" },
    { name: "is_active", label: "Active", type: "boolean", defaultValue: true },
  ],
  institution: [
    { name: "name", label: "Name", required: true, placeholder: "Example Bank" },
    { name: "code", label: "Code", placeholder: "EXB" },
    { name: "logo", label: "Institution logo", type: "image" },
    { name: "is_active", label: "Active", type: "boolean", defaultValue: true },
  ],
  account: [
    { name: "institution_id", label: "Bank", type: "select", optionsLoader: bankChoices, emptyLabel: "No bank" },
    { name: "institution_name", label: "New bank name", required: true, defaultValue: null, placeholder: "e.g. ABA Bank", hideInTable: true, showWhen: { field: "institution_id", value: NEW_BANK } },
    { name: "currency_code", label: "Currency", type: "select", required: true, optionsLoader: accountCurrencyChoices, hint: "A currency you have not used yet is added for you." },
    { name: "name", label: "Account name", required: true, placeholder: "Everyday checking" },
    { name: "account_type", label: "Account type", type: "select", required: true, optionsLoader: financialAccountTypesApi.list },
    { name: "term_length", label: "Term", type: "number", required: true, defaultValue: null, placeholder: "12", showWhen: { field: "account_type", value: "fixed_savings" }, hint: "Counted from the opening balance date. Money can be added, but not taken out, until it ends." },
    { name: "term_unit", label: "Term in", type: "select", required: true, defaultValue: null, showWhen: { field: "account_type", value: "fixed_savings" }, optionsLoader: termUnitOptions },
    { name: "account_number_masked", label: "Masked account number", placeholder: "•••• 1234" },
    { name: "opening_balance", label: "Opening balance", type: "number", defaultValue: 0, placeholder: "0.00" },
    { name: "opening_balance_date", label: "Opening balance date", type: "date", required: true, defaultValueFactory: () => localDateKey(), hint: "The balance starts from the opening amount. Every transaction you record then changes it." },
    { name: "is_active", label: "Active", type: "boolean", defaultValue: true },
  ],
  category: [
    { name: "name", label: "Name", required: true, placeholder: "Groceries" },
    { name: "icon", label: "Icon", type: "select", optionsLoader: categoryIconOptions },
    { name: "color", label: "Color", type: "color", defaultValue: "#22c55e" },
    { name: "type", label: "Type", type: "select", required: true, optionsLoader: categoryTypeOptions },
    { name: "parent_id", label: "Parent category", type: "number", optionsLoader: categoryOptions },
    { name: "is_system", label: "System category", type: "boolean" },
  ],
  tag: [
    { name: "name", label: "Name", required: true, placeholder: "Vacation" },
    { name: "color", label: "Color", type: "color", defaultValue: "#f97316" },
  ],
  tagAssignment: [
    { name: "transaction_id", label: "Transaction", type: "number", required: true, optionsLoader: transactionOptions },
    { name: "tag_id", label: "Tag", type: "number", required: true, optionsLoader: tagOptions },
  ],
  transaction: [
    { name: "account_id", label: "Account", type: "number", required: true, optionsLoader: accountOptions },
    { name: "transfer_account_id", label: "To account", type: "number", required: true, defaultValue: null, showWhen: { field: "type", value: "transfer" }, optionsLoader: accountOptions },
    { name: "transfer_amount", label: "Amount received", type: "number", defaultValue: null, hideInTable: true, showWhen: { field: "type", value: "transfer" }, hint: "Only needed when the two accounts use different currencies." },
    { name: "category_id", label: "Category", type: "number", optionsLoader: categoryOptions },
    { name: "amount", label: "Amount", type: "number", required: true, placeholder: "25.50" },
    { name: "currency_id", label: "Currency", type: "number", hideInForm: true, optionsLoader: currencyOptions },
    { name: "transaction_date", label: "Date and time", type: "datetime-local", required: true, hideOnCreate: true, defaultValueFactory: () => new Date().toISOString() },
    { name: "description", label: "Description", placeholder: "Lunch at Corner Cafe" },
    { name: "notes", label: "Notes", type: "textarea", hideOnCreate: true, defaultValue: null, placeholder: "Add any details about this transaction" },
    { name: "type", label: "Type", type: "select", required: true, defaultValue: "expense", optionsLoader: transactionTypeOptions },
    { name: "is_recurring", label: "Recurring", type: "boolean", hideOnCreate: true, defaultValue: false },
    { name: "recurring_rule_id", label: "Recurring rule", type: "number", hideOnCreate: true, defaultValue: null, optionsLoader: recurringOptions },
  ],
  recurring: [
    { name: "account_id", label: "Account", type: "number", required: true, optionsLoader: accountOptions },
    { name: "category_id", label: "Category", type: "number", optionsLoader: categoryOptions },
    { name: "amount", label: "Amount", type: "number", required: true, placeholder: "120.00" },
    { name: "currency_id", label: "Currency", type: "number", required: true, optionsLoader: currencyOptions },
    { name: "type", label: "Type", type: "select", required: true, optionsLoader: transactionTypeOptions },
    { name: "frequency", label: "Frequency", type: "select", required: true, optionsLoader: frequencyOptions },
    { name: "interval", label: "Interval", type: "number", required: true, defaultValue: 1, placeholder: "1" },
    { name: "start_date", label: "Start date", type: "date", required: true, placeholder: "2025-01-01" },
    { name: "end_date", label: "End date", type: "date", placeholder: "2025-12-31" },
    { name: "next_due_date", label: "Next due date", type: "date", required: true, placeholder: "2025-02-01" },
    { name: "description", label: "Description", placeholder: "Monthly rent" },
    { name: "is_active", label: "Active", type: "boolean", defaultValue: true },
  ],
  transactionImport: [
    { name: "account_id", label: "Account", type: "number", required: true, optionsLoader: accountOptions },
    { name: "file_name", label: "File name", required: true, placeholder: "bank-statement-2025-01.csv" },
    { name: "file_type", label: "File type", type: "select", required: true, optionsLoader: importFileTypeOptions },
    { name: "status", label: "Status", type: "select", required: true, optionsLoader: importStatusOptions },
    { name: "imported_count", label: "Imported count", type: "number", defaultValue: 0, placeholder: "0" },
    { name: "error_count", label: "Error count", type: "number", defaultValue: 0, placeholder: "0" },
    { name: "error_log", label: "Error log", type: "textarea", placeholder: "Describe any rows that could not be imported" },
    { name: "started_at", label: "Started at", type: "date", placeholder: "2025-01-31" },
    { name: "completed_at", label: "Completed at", type: "date", placeholder: "2025-01-31" },
  ],
  importedTransaction: [
    { name: "import_id", label: "Import", type: "number", required: true, optionsLoader: importOptions },
    { name: "raw_data", label: "Raw data", type: "textarea", required: true, placeholder: "Paste the imported row or source data" },
    { name: "transaction_id", label: "Transaction", type: "number", optionsLoader: transactionOptions },
    { name: "status", label: "Status", type: "select", required: true, optionsLoader: importedRowStatusOptions },
    { name: "error_message", label: "Error message", type: "textarea", placeholder: "Explain why this row could not be processed" },
  ],
  budget: [
    { name: "name", label: "Name", required: true, placeholder: "Monthly household budget" },
    { name: "period_type", label: "Period type", type: "select", required: true, optionsLoader: budgetPeriodOptions },
    { name: "start_date", label: "Start date", type: "date", required: true, placeholder: "2025-01-01" },
    { name: "end_date", label: "End date", type: "date", required: true, placeholder: "2025-01-31" },
    { name: "total_amount", label: "Total amount", type: "number", required: true, placeholder: "2500.00" },
    { name: "currency_id", label: "Currency", type: "number", required: true, optionsLoader: currencyOptions },
    { name: "is_active", label: "Active", type: "boolean", defaultValue: true },
  ],
  budgetCategory: [
    { name: "budget_id", label: "Budget", type: "number", required: true, optionsLoader: budgetOptions },
    { name: "category_id", label: "Category", type: "number", required: true, optionsLoader: categoryOptions },
    { name: "allocated_amount", label: "Allocated amount", type: "number", required: true, placeholder: "500.00" },
    { name: "spent_amount", label: "Spent amount", type: "number", defaultValue: 0, placeholder: "0.00" },
  ],
  goal: [
    { name: "name", label: "Name", required: true, placeholder: "Emergency fund" },
    { name: "target_amount", label: "Target amount", type: "number", required: true, placeholder: "5000.00" },
    { name: "currency_id", label: "Currency", type: "number", required: true, optionsLoader: currencyOptions },
    { name: "account_id", label: "Savings account", type: "number", required: true, optionsLoader: accountOptions, hint: "Money you save to this goal is added to this account." },
    { name: "current_amount", label: "Saved so far", type: "number", defaultValue: 0, placeholder: "0.00", hideOnEdit: true, hint: "Money already in the account. Add more later in Goal deposits." },
    { name: "target_date", label: "Target date", type: "date", placeholder: "2025-12-31" },
    { name: "status", label: "Status", type: "select", required: true, optionsLoader: goalStatusOptions },
    { name: "reminder_mode", label: "Remind me", type: "select", required: true, defaultValue: "milestones", optionsLoader: goalReminderOptions, hint: "Normal tells you at 25%, 50%, 75% and 100%, and 30, 14, 7, 3 and 1 days before the date. Every day reminds you each day you have not saved, with what to save." },
    { name: "description", label: "Description", type: "textarea", placeholder: "Save for unexpected expenses" },
    { name: "icon", label: "Icon", placeholder: "shield" },
    { name: "color", label: "Color", type: "color", defaultValue: "#6366f1" },
  ],
  contribution: [
    { name: "goal_id", label: "Savings goal", type: "number", required: true, optionsLoader: goalOptions },
    { name: "amount", label: "Amount", type: "number", required: true, placeholder: "100.00" },
    { name: "from_account_id", label: "Take money from", type: "number", optionsLoader: accountOptions, emptyLabel: "New money", hint: "Choose an account to move money into the goal’s savings account, or keep “New money” to add it there." },
    { name: "contribution_date", label: "Contribution date", type: "date", required: true, defaultValueFactory: () => localDateKey() },
    { name: "notes", label: "Notes", type: "textarea", placeholder: "Monthly savings deposit" },
  ],
  attachment: [
    { name: "transaction_id", label: "Transaction", type: "number", optionsLoader: transactionOptions },
    { name: "file_name", label: "File name", required: true, placeholder: "receipt-2025-01.jpg" },
    { name: "file_path", label: "File path", required: true, placeholder: "receipts/receipt-2025-01.jpg" },
    { name: "file_type", label: "File type", type: "select", required: true, optionsLoader: attachmentTypeOptions },
    { name: "file_size", label: "File size (bytes)", type: "number", required: true, placeholder: "245760" },
    { name: "description", label: "Description", type: "textarea", placeholder: "Receipt for the grocery purchase" },
  ],
  billReminder: [
    { name: "name", label: "Name", required: true, placeholder: "Electricity bill" },
    { name: "amount", label: "Amount", type: "number", placeholder: "85.00" },
    { name: "currency_id", label: "Currency", type: "number", required: true, optionsLoader: currencyOptions },
    { name: "due_date", label: "Due date", type: "date", required: true, placeholder: "2025-02-15" },
    { name: "frequency", label: "Frequency", type: "select", optionsLoader: frequencyOptions },
    { name: "category_id", label: "Category", type: "number", optionsLoader: categoryOptions },
    { name: "account_id", label: "Account", type: "number", optionsLoader: accountOptions },
    { name: "is_paid", label: "Paid", type: "boolean" },
    { name: "paid_at", label: "Paid at", type: "date", placeholder: "2025-02-15" },
    { name: "notes", label: "Notes", type: "textarea", placeholder: "Pay before the due date" },
  ],
} satisfies Record<string, ResourceField[]>;

/** The currency code out of "USD — US Dollar", to write after an amount. */
function money(amount: unknown, currency: string): string {
  const value = Number(amount ?? 0);
  return [formatNumber(value, Number.isInteger(value) ? 0 : 2), currency.split(" — ")[0]].filter(Boolean).join(" ");
}

function sentence(value: unknown): string {
  const text = String(value ?? "").replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function day(value: unknown): string {
  return typeof value === "string" ? formatRecordDate(value).slice(0, 10) : "";
}

function join(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

function define<T extends { id: number }>(
  api: ResourceApi<T>,
  details: Omit<RecordResource, "list" | "create" | "update" | "remove">,
): RecordResource {
  return {
    ...details,
    list: async () => (await api.list()) as unknown as RecordRow[],
    create: async (input) => (await api.create(input as Partial<T>)) as unknown as RecordRow,
    update: (id, input) => api.update(id, input as Partial<T>),
    remove: (id) => api.remove(id),
  };
}

/** Everything that is kept as a simple list with a form, as on the web. */
export const recordResources: Record<string, RecordResource> = {
  accounts: define(financialAccountsApi, {
    title: "Accounts", one: "account", key: "accounts", fields: resourceFields.account, icon: "wallet", tone: "green",
    description: "See what is in each account, and move money in, out, or between them.",
    describe: (row) => ({ title: String(row.name) }),
  }),
  transactions: define(transactionsApi, {
    title: "Transactions", one: "transaction", key: "transactions", fields: resourceFields.transaction, ownerScoped: true, icon: "swap-horizontal", tone: "orange",
    description: "Record and review your income, expenses, and transfers.",
    describe: (row) => ({ title: String(row.description ?? sentence(row.type)) }),
  }),
  currencies: define(currenciesApi, {
    title: "Currencies", one: "currency", key: "records:currencies", fields: resourceFields.currency, icon: "logo-usd", tone: "green",
    description: "Choose the currencies used across your finance records.",
    describe: (row) => ({ title: String(row.name), subtitle: join(String(row.code), !row.is_active && "Not active"), value: String(row.symbol) }),
  }),
  institutions: define(financialInstitutionsApi, {
    title: "Banks", one: "bank", key: "records:institutions", fields: resourceFields.institution, icon: "business", tone: "sky",
    description: "Manage banks and financial providers linked to your accounts.",
    uploadImage: financialInstitutionsApi.uploadLogo,
    removeImage: financialInstitutionsApi.removeLogo,
    describe: (row) => ({ title: String(row.name), subtitle: join(row.code ? String(row.code) : "", !row.is_active && "Not active") }),
  }),
  categories: define(transactionCategoriesApi, {
    title: "Categories", one: "category", key: "records:categories", fields: resourceFields.category, ownerScoped: true, icon: "pricetags", tone: "orange",
    description: "Sort your transactions, so reports show where money goes.",
    describe: (row, label) => ({ title: String(row.name), subtitle: join(sentence(row.type), row.parent_id !== null && `In ${label("parent_id").split(" · ")[0]}`), emoji: categoryEmoji(row.icon as string | null), color: row.color as string | null }),
  }),
  tags: define(transactionTagsApi, {
    title: "Tags", one: "tag", key: "records:tags", fields: resourceFields.tag, ownerScoped: true, icon: "pricetag", tone: "red",
    description: "Create labels you can assign to transactions.",
    describe: (row) => ({ title: String(row.name), color: row.color as string | null }),
  }),
  "tag-assignments": define(transactionTagAssignmentsApi, {
    title: "Tagged transactions", one: "tagged transaction", key: "records:tag-assignments", fields: resourceFields.tagAssignment, icon: "link", tone: "violet",
    description: "Connect existing tags to specific transactions.",
    describe: (_row, label) => ({ title: label("tag_id"), subtitle: label("transaction_id") }),
  }),
  recurring: define(recurringTransactionsApi, {
    title: "Recurring", one: "recurring transaction", key: "records:recurring", fields: resourceFields.recurring, ownerScoped: true, icon: "repeat", tone: "violet",
    description: "Scheduled transactions and their next due dates.",
    describe: (row, label) => ({
      title: String(row.description || sentence(row.type)),
      subtitle: join(sentence(row.frequency), `Next ${day(row.next_due_date)}`, !row.is_active && "Not active"),
      value: `${row.type === "income" ? "+" : row.type === "expense" ? "−" : ""}${money(row.amount, label("currency_id"))}`,
    }),
  }),
  imports: define(transactionImportsApi, {
    title: "Imports", one: "import", key: "records:imports", fields: resourceFields.transactionImport, ownerScoped: true, icon: "cloud-upload", tone: "sky",
    description: "Statements and receipts you imported, and how each one went.",
    describe: (row) => ({ title: String(row.file_name), subtitle: join(sentence(row.status), `${Number(row.imported_count ?? 0)} added`, Number(row.error_count) > 0 && `${Number(row.error_count)} failed`) }),
  }),
  "imported-rows": define(importedTransactionsApi, {
    title: "Imported rows", one: "imported row", key: "records:imported-rows", fields: resourceFields.importedTransaction, icon: "list", tone: "amber",
    description: "The single rows found in your statement imports.",
    describe: (row, label) => ({ title: label("import_id").split(" · ")[0] || `Row ${row.id}`, subtitle: join(sentence(row.status), String(row.error_message ?? "")) }),
  }),
  budgets: define(budgetsApi, {
    title: "Budgets", one: "budget", key: "records:budgets", fields: resourceFields.budget, ownerScoped: true, icon: "speedometer", tone: "amber",
    description: "Set spending limits for a period.",
    describe: (row, label) => ({ title: String(row.name), subtitle: join(`${day(row.start_date)} to ${day(row.end_date)}`, !row.is_active && "Not active"), value: money(row.total_amount, label("currency_id")) }),
  }),
  "budget-categories": define(budgetCategoriesApi, {
    title: "Budget parts", one: "budget part", key: "records:budget-categories", fields: resourceFields.budgetCategory, icon: "layers", tone: "amber",
    description: "Give each category its own share of a budget.",
    describe: (row, label) => ({ title: label("category_id").split(" · ")[0], subtitle: label("budget_id"), value: `${formatNumber(Number(row.spent_amount))} / ${formatNumber(Number(row.allocated_amount))}` }),
  }),
  goals: define(goalsApi, {
    title: "Savings goals", one: "goal", key: "records:goals", fields: resourceFields.goal, ownerScoped: true, icon: "flag", tone: "green",
    description: "Set savings targets and follow your progress.",
    describe: (row, label) => ({ title: String(row.name), subtitle: join(sentence(row.status), row.target_date ? `by ${day(row.target_date)}` : ""), value: money(row.target_amount, label("currency_id")) }),
  }),
  contributions: define(goalContributionsApi, {
    title: "Goal deposits", one: "deposit", key: "records:contributions", fields: resourceFields.contribution, icon: "trending-up", tone: "green",
    description: "Money you saved toward your goals. It is added to the goal’s account.",
    describe: (row, label) => ({ title: label("goal_id"), subtitle: join(day(row.contribution_date), row.from_account_id ? `from ${label("from_account_id").split(" (")[0]}` : "New money"), value: `+${formatNumber(Number(row.amount))}` }),
  }),
  attachments: define(attachmentsApi, {
    title: "Attachments", one: "attachment", key: "records:attachments", fields: resourceFields.attachment, ownerScoped: true, icon: "attach", tone: "sky",
    description: "Supporting files for the transactions they document.",
    describe: (row) => ({ title: String(row.file_name), subtitle: join(String(row.file_type), `${formatNumber(Number(row.file_size) / 1024, 0, 0)} KB`) }),
  }),
  bills: define(billRemindersApi, {
    title: "Bills", one: "bill", key: "records:bills", fields: resourceFields.billReminder, ownerScoped: true, icon: "receipt", tone: "red",
    description: "Upcoming bills, due dates, and what is paid.",
    describe: (row, label) => ({ title: String(row.name), subtitle: join(row.is_paid ? "Paid" : `Due ${day(row.due_date)}`, row.frequency ? sentence(row.frequency) : ""), value: row.amount === null ? undefined : money(row.amount, label("currency_id")), done: row.is_paid === true }),
  }),
};
