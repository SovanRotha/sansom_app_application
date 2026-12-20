import { financialAccountsApi, transactionCategoriesApi, transactionsApi, type FinancialAccount, type Transaction, type TransactionCategory } from "./api";
import { parseRecordDate } from "./dates";
import { useQuery, type Query } from "./query";

export function useAccounts(): Query<FinancialAccount[]> {
  return useQuery("accounts", financialAccountsApi.list);
}

/** Newest day first, then the latest added, so a new entry is at the top. */
export function useTransactions(userId: number): Query<Transaction[]> {
  return useQuery("transactions", async () =>
    (await transactionsApi.list())
      .filter((transaction) => transaction.user_id === userId)
      .sort(
        (left, right) =>
          parseRecordDate(right.transaction_date).getTime() - parseRecordDate(left.transaction_date).getTime() ||
          right.id - left.id,
      ),
  );
}

export function useCategories(userId: number): Query<TransactionCategory[]> {
  return useQuery("categories", async () =>
    (await transactionCategoriesApi.list()).filter((category) => category.user_id === userId || category.is_system),
  );
}

export type CurrencyTotal = { account: FinancialAccount; amount: number; count: number };

/** What is in all active accounts together, for each currency; the user's own currency first. */
export function currencyTotals(accounts: FinancialAccount[], defaultCurrencyId?: number): CurrencyTotal[] {
  const totals = new Map<number, CurrencyTotal>();
  accounts.forEach((account) => {
    if (!account.is_active || typeof account.current_balance !== "number") return;
    const total = totals.get(account.currency_id);
    totals.set(account.currency_id, {
      account: total?.account ?? account,
      amount: (total?.amount ?? 0) + account.current_balance,
      count: (total?.count ?? 0) + 1,
    });
  });
  return [...totals.values()].sort(
    (left, right) =>
      Number(right.account.currency_id === defaultCurrencyId) - Number(left.account.currency_id === defaultCurrencyId) ||
      right.count - left.count,
  );
}

export type TransactionType = "expense" | "income" | "transfer";

export function typeOf(transaction: { type: string }): TransactionType {
  const type = transaction.type.toLowerCase();
  return type.includes("income") ? "income" : type.includes("transfer") ? "transfer" : "expense";
}
