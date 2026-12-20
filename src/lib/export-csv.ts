import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { FinancialAccount, Transaction, TransactionCategory } from "./api";
import { formatRecordDate, localDateKey } from "./dates";

function cell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Keeps a spreadsheet from running a description as a formula.
  if (/^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

/** Makes a spreadsheet file and opens the phone's share menu for it. */
export async function shareTransactions(transactions: Transaction[], accounts: FinancialAccount[], categories: TransactionCategory[]): Promise<void> {
  const accountName = (id: number | null) => accounts.find((item) => item.id === id)?.name ?? "";
  const rows = [
    ["ID", "Date and time", "Type", "Amount", "Currency", "Account", "To account", "Amount received", "Category", "Description", "Notes"],
    ...transactions.map((item) => [
      item.id,
      formatRecordDate(item.transaction_date),
      item.type,
      Number(item.amount),
      accounts.find((account) => account.currency_id === item.currency_id)?.currency?.code ?? "",
      accountName(item.account_id),
      accountName(item.transfer_account_id),
      item.transfer_amount === null ? "" : Number(item.transfer_amount),
      categories.find((category) => category.id === item.category_id)?.name ?? "",
      item.description,
      item.notes,
    ]),
  ];
  const file = new File(Paths.cache, `transactions-${localDateKey()}.csv`);
  file.create({ overwrite: true });
  file.write(`\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}`);
  await Sharing.shareAsync(file.uri, { mimeType: "text/csv", UTI: "public.comma-separated-values-text", dialogTitle: "Share transactions" });
}
