import {
  billRemindersApi,
  budgetCategoriesApi,
  budgetsApi,
  currenciesApi,
  exchangeRatesApi,
  financialAccountsApi,
  goalsApi,
  transactionCategoriesApi,
  transactionsApi,
  type BillReminder,
  type Budget,
  type BudgetCategory,
  type Currency,
  type ExchangeRate,
  type FinancialAccount,
  type Goal,
  type Transaction,
  type TransactionCategory,
} from "./api";
import { parseRecordDate as parseDate } from "./dates";
import { dayMonth, LONG_MONTHS, shortMonth, WEEKDAYS } from "./format";
import type { Colors } from "./theme";

export type Period = "week" | "month" | "year";
type DateRange = { start: Date; end: Date };
export type OverviewData = {
  transactions: Transaction[];
  accounts: FinancialAccount[];
  budgets: Budget[];
  budgetCategories: BudgetCategory[];
  goals: Goal[];
  bills: BillReminder[];
  categories: TransactionCategory[];
  currencies: Currency[];
  exchangeRates: ExchangeRate[];
};

export type SpendingBucket = {
  label: string;
  fullLabel: string;
  income: number;
  expense: number;
  segments: { key: string; label: string; color: string; value: number }[];
};

function getRange(period: Period, now: Date): DateRange {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (period === "week") {
    const daysFromMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysFromMonday);
  } else if (period === "month") {
    start.setDate(1);
  } else {
    start.setMonth(0, 1);
  }

  return { start, end };
}

function previousRange(range: DateRange): DateRange {
  const duration = range.end.getTime() - range.start.getTime() + 1;
  const end = new Date(range.start.getTime() - 1);
  return {
    start: new Date(end.getTime() - duration + 1),
    end,
  };
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isWithin(value: string, range: DateRange): boolean {
  const date = parseDate(value);
  return date >= range.start && date <= range.end;
}

function latestExchangeRate(
  exchangeRates: ExchangeRate[],
  fromCurrencyId: number,
  toCurrencyId: number,
  date: Date,
): number | null {
  if (fromCurrencyId === toCurrencyId) {
    return 1;
  }

  const asOf = formatLocalDate(date);
  const rates = [...exchangeRates].sort((left, right) =>
    right.effective_date.localeCompare(left.effective_date),
  );
  // Rates are saved from the first day they were needed. Older dates use the first one.
  const rateFor = (baseCurrencyId: number, targetCurrencyId: number) => {
    const pair = rates.filter(
      (rate) =>
        rate.base_currency_id === baseCurrencyId &&
        rate.target_currency_id === targetCurrencyId,
    );
    return Number(
      (pair.find((rate) => rate.effective_date.slice(0, 10) <= asOf) ?? pair.at(-1))?.rate ?? 0,
    );
  };

  const direct = rateFor(fromCurrencyId, toCurrencyId);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const inverse = rateFor(toCurrencyId, fromCurrencyId);
  return Number.isFinite(inverse) && inverse > 0 ? 1 / inverse : null;
}

function convertAmount(
  amount: number,
  fromCurrencyId: number,
  toCurrencyId: number,
  exchangeRates: ExchangeRate[],
  date: Date,
): number | null {
  const rate = latestExchangeRate(
    exchangeRates,
    fromCurrencyId,
    toCurrencyId,
    date,
  );
  return rate === null ? null : amount * rate;
}

function isIncome(transaction: Transaction): boolean {
  return transaction.type.toLowerCase().includes("income");
}

function isExpense(transaction: Transaction): boolean {
  return transaction.type.toLowerCase().includes("expense");
}

export function periodName(period: Period): string {
  return period === "week" ? "this week" : period === "month" ? "this month" : "this year";
}

export function changeLabel(current: number, previous: number): string {
  if (previous === 0) {
    return current === 0 ? "No change" : "New this period";
  }

  const percentage = ((current - previous) / Math.abs(previous)) * 100;
  const sign = percentage > 0 ? "+" : "";
  return `${sign}${percentage.toFixed(1)}% vs last period`;
}

export async function fetchOverview(userId: number): Promise<OverviewData> {
  const [
    transactions,
    accounts,
    budgets,
    budgetCategories,
    goals,
    bills,
    categories,
    currencies,
    exchangeRates,
  ] = await Promise.all([
    transactionsApi.list(),
    financialAccountsApi.list(),
    budgetsApi.list(),
    budgetCategoriesApi.list(),
    goalsApi.list(),
    billRemindersApi.list(),
    transactionCategoriesApi.list(),
    currenciesApi.list(),
    exchangeRatesApi.list(),
  ]);

  return {
    transactions: transactions.filter(
      (transaction) => transaction.user_id === userId,
    ),
    accounts,
    budgets: budgets.filter((budget) => budget.user_id === userId),
    budgetCategories,
    goals: goals.filter((goal) => goal.user_id === userId),
    bills: bills.filter((bill) => bill.user_id === userId),
    categories: categories.filter((category) => category.user_id === userId),
    currencies,
    exchangeRates,
  };
}

const DAY_MS = 86_400_000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Whole calendar days between two dates; rounding absorbs daylight-saving shifts. */
function daysBetween(from: Date, to: Date): number {
  return Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY_MS,
  );
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function runningTotal(values: number[], start = 0): number[] {
  const totals = [start];
  values.forEach((value) => totals.push(totals[totals.length - 1] + value));
  return totals;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function bucketSlots(period: Period, range: DateRange): { label: string; fullLabel: string }[] {
  if (period === "year") {
    return LONG_MONTHS.map((month, index) => ({
      label: shortMonth(index),
      fullLabel: `${month} ${range.start.getFullYear()}`,
    }));
  }
  const length =
    period === "week" ? 7 : new Date(range.start.getFullYear(), range.start.getMonth() + 1, 0).getDate();
  return Array.from({ length }, (_, day) => {
    const date = addDays(range.start, day);
    return {
      label: period === "week" ? WEEKDAYS[date.getDay()] : String(date.getDate()),
      fullLabel: `${WEEKDAYS[date.getDay()]}, ${dayMonth(date)}`,
    };
  });
}

export type CategoryRow = {
  key: string;
  /** The donut slice this row belongs to; small categories share one slice. */
  sliceKey: string;
  name: string;
  color: string;
  amount: number;
  count: number;
  subcategories: { name: string; amount: number; count: number }[];
  latest: { transaction: Transaction; amount: number }[];
};

const OTHER_SLICE = "other";
/** The numbers behind the Reports screen, worked out the same way as on the web. */
export function buildReport(data: OverviewData, period: Period, defaultCurrencyId: number | undefined, colors: Colors) {
  const now = new Date();
  const range = getRange(period, now);
  const previous = previousRange(range);
  const targetCurrencyId =
    defaultCurrencyId ??
    data.accounts[0]?.currency_id ??
    data.currencies[0]?.id ??
    0;
  const targetCurrency = data.currencies.find(
    (currency) => currency.id === targetCurrencyId,
  );
  const storedCurrencyCode = targetCurrency?.code.trim().toUpperCase() ?? "";
  const currencyNameCode = targetCurrency?.name.trim().toUpperCase() ?? "";
  const currencyCode = /^[A-Z]{3}$/.test(storedCurrencyCode)
    ? storedCurrencyCode
    : /^[A-Z]{3}$/.test(currencyNameCode)
      ? currencyNameCode
      : storedCurrencyCode || "USD";
  const currencySymbol = targetCurrency?.symbol ?? "$";
  const hasValidCurrencyCode = /^[A-Z]{3}$/i.test(currencyCode);
  const currencyLabel = hasValidCurrencyCode
    ? currencyCode.toUpperCase()
    : targetCurrency
      ? targetCurrency.name || "Unknown currency"
      : "Unknown currency";

  const amountInTarget = (
    amount: number,
    currencyId: number,
    date: Date,
  ) =>
    convertAmount(
      amount,
      currencyId,
      targetCurrencyId,
      data.exchangeRates,
      date,
    );

  const entries = data.transactions.map((transaction) => {
    const date = parseDate(transaction.transaction_date);
    return {
      transaction,
      date,
      income: isIncome(transaction),
      expense: isExpense(transaction),
      // Amounts without an exchange rate are left out of every total.
      amount:
        amountInTarget(
          Number(transaction.amount),
          transaction.currency_id,
          date,
        ) ?? 0,
    };
  });
  const currentEntries = entries.filter((entry) =>
    isWithin(entry.transaction.transaction_date, range),
  );
  const withoutRate = data.transactions.filter(
    (transaction) => isWithin(transaction.transaction_date, range) && amountInTarget(Number(transaction.amount), transaction.currency_id, parseDate(transaction.transaction_date)) === null,
  ).length;
  const previousEntries = entries.filter((entry) =>
    isWithin(entry.transaction.transaction_date, previous),
  );

  const dayCount = daysBetween(range.start, range.end) + 1;
  const dailyTotals = (
    source: typeof entries,
    start: Date,
    kind: "income" | "expense",
  ) => {
    const days = Array.from({ length: dayCount }, () => 0);
    source.forEach((entry) => {
      const day = daysBetween(start, entry.date);
      if (entry[kind] && day >= 0 && day < dayCount) {
        days[day] += entry.amount;
      }
    });
    return days;
  };
  const dailyIncome = dailyTotals(currentEntries, range.start, "income");
  const dailyExpenses = dailyTotals(currentEntries, range.start, "expense");
  const previousDailyExpenses = dailyTotals(
    previousEntries,
    previous.start,
    "expense",
  );

  const income = sum(dailyIncome);
  const expenses = sum(dailyExpenses);
  const previousIncome = sum(
    dailyTotals(previousEntries, previous.start, "income"),
  );
  const previousExpenses = sum(previousDailyExpenses);
  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  const activeAccounts = data.accounts.filter((account) => account.is_active);
  /** The same rule as each account's own balance: every movement counts, whatever its day. */
  const movement = (accountId: number | null, date: Date, amount: number) =>
    activeAccounts.some((account) => account.id === accountId) ? [{ date, amount }] : [];
  const openings = activeAccounts.map((account) => {
    const openingDate = parseDate(account.opening_balance_date);
    const amount = amountInTarget(Number(account.opening_balance), account.currency_id, openingDate) ?? 0;
    // Money that moved earlier came out of the opening amount, so the trend starts with it.
    const date = entries.reduce(
      (earliest, entry) =>
        [entry.transaction.account_id, entry.transaction.transfer_account_id].includes(account.id) && entry.date < earliest
          ? entry.date
          : earliest,
      openingDate,
    );
    return { date, amount };
  });
  const balanceChanges = [
    ...openings,
    ...entries.flatMap(({ transaction, date, income: isIn, expense: isOut, amount }) => {
      if (isIn || isOut) return movement(transaction.account_id, date, isIn ? amount : -amount);
      if (!transaction.type.toLowerCase().includes("transfer")) return [];
      const destination = data.accounts.find((account) => account.id === transaction.transfer_account_id);
      const received = destination && transaction.transfer_amount
        ? (amountInTarget(Number(transaction.transfer_amount), destination.currency_id, date) ?? 0)
        : amount;
      return [
        ...movement(transaction.account_id, date, -amount),
        ...movement(transaction.transfer_account_id, date, received),
      ];
    }),
  ];
  const previousBalance = sum(
    balanceChanges
      .filter((change) => change.date < range.start)
      .map((change) => change.amount),
  );
  const dailyBalance = dailyIncome.map(() => 0);
  balanceChanges.forEach((change) => {
    if (change.date >= range.start && change.date <= range.end) {
      dailyBalance[daysBetween(range.start, change.date)] += change.amount;
    }
  });
  const balanceTrend = runningTotal(dailyBalance, previousBalance);
  const balance = balanceTrend[balanceTrend.length - 1];
  // Running totals include the opening value, so even day one draws a line.
  const trendLabels = [
    "Start",
    ...dailyIncome.map((_, day) => dayMonth(addDays(range.start, day))),
  ];

  const categoryById = new Map(
    data.categories.map((category) => [category.id, category]),
  );
  const rootCategory = (id: number | null) => {
    let category = id === null ? undefined : categoryById.get(id);
    const seen = new Set<number>();
    while (category?.parent_id && !seen.has(category.id)) {
      seen.add(category.id);
      const parent = categoryById.get(category.parent_id);
      if (!parent) {
        break;
      }
      category = parent;
    }
    return category
      ? { key: String(category.id), name: category.name }
      : { key: "uncategorized", name: "Uncategorized" };
  };

  // Colours come from all-time spending, so a category keeps its colour when
  // the period changes.
  const allTimeTotals = new Map<string, number>();
  entries.forEach((entry) => {
    if (entry.expense) {
      const { key } = rootCategory(entry.transaction.category_id);
      allTimeTotals.set(key, (allTimeTotals.get(key) ?? 0) + entry.amount);
    }
  });
  const colorByCategory = new Map(
    [...allTimeTotals]
      .sort((left, right) => right[1] - left[1])
      .slice(0, colors.charts.length)
      .map(([key], index) => [key, colors.charts[index]]),
  );

  const rowsByKey = new Map<string, CategoryRow>();
  currentEntries
    .filter((entry) => entry.expense && entry.amount > 0)
    .sort((left, right) => right.date.getTime() - left.date.getTime())
    .forEach(({ transaction, amount }) => {
      const root = rootCategory(transaction.category_id);
      const color = colorByCategory.get(root.key);
      const row: CategoryRow = rowsByKey.get(root.key) ?? {
        key: root.key,
        sliceKey: color ? root.key : OTHER_SLICE,
        name: root.name,
        color: color ?? colors.chartOther,
        amount: 0,
        count: 0,
        subcategories: [],
        latest: [],
      };
      rowsByKey.set(root.key, row);
      row.amount += amount;
      row.count += 1;
      if (row.latest.length < 4) {
        row.latest.push({ transaction, amount });
      }
      const isChild =
        transaction.category_id !== null &&
        String(transaction.category_id) !== root.key;
      const name = isChild
        ? (categoryById.get(transaction.category_id ?? 0)?.name ?? "General")
        : "General";
      const subcategory = row.subcategories.find(
        (item) => item.name === name,
      );
      if (subcategory) {
        subcategory.amount += amount;
        subcategory.count += 1;
      } else {
        row.subcategories.push({ name, amount, count: 1 });
      }
    });
  const categoryRows = [...rowsByKey.values()].sort(
    (left, right) => right.amount - left.amount,
  );
  categoryRows.forEach((row) =>
    row.subcategories.sort((left, right) => right.amount - left.amount),
  );

  const sliceOrder = [...colorByCategory.keys(), OTHER_SLICE];
  const slices = sliceOrder.flatMap((key) => {
    const rows = categoryRows.filter((row) => row.sliceKey === key);
    return rows.length
      ? [
          {
            key,
            label: key === OTHER_SLICE ? "All other" : rows[0].name,
            color: rows[0].color,
            value: sum(rows.map((row) => row.amount)),
            count: sum(rows.map((row) => row.count)),
          },
        ]
      : [];
  });

  const bucketOf = (date: Date) =>
    period === "year" ? date.getMonth() : daysBetween(range.start, date);
  const bucketEntries = bucketSlots(period, range).map((slot, index) => ({
    ...slot,
    entries: currentEntries.filter((entry) => bucketOf(entry.date) === index),
  }));
  const bucketExpenses = bucketEntries.map((bucket) =>
    sum(
      bucket.entries
        .filter((entry) => entry.expense)
        .map((entry) => entry.amount),
    ),
  );
  const buckets: SpendingBucket[] = bucketEntries.map((bucket, index) => ({
    label: bucket.label,
    fullLabel: bucket.fullLabel,
    income: sum(
      bucket.entries
        .filter((entry) => entry.income)
        .map((entry) => entry.amount),
    ),
    expense: bucketExpenses[index],
    segments: slices.flatMap((slice) => {
      const value = sum(
        bucket.entries
          .filter((entry) => {
            const { key } = rootCategory(entry.transaction.category_id);
            return (
              entry.expense &&
              (colorByCategory.has(key) ? key : OTHER_SLICE) === slice.key
            );
          })
          .map((entry) => entry.amount),
      );
      return value > 0
        ? [{ key: slice.key, label: slice.label, color: slice.color, value }]
        : [];
    }),
  }));

  const activeBudgets = data.budgets
    .filter(
      (budget) =>
        budget.is_active &&
        parseDate(budget.start_date) <= range.end &&
        parseDate(budget.end_date) >= range.start,
    )
    .map((budget) => {
      const spent = data.budgetCategories
        .filter((category) => category.budget_id === budget.id)
        .reduce((total, category) => total + Number(category.spent_amount), 0);
      const budgetTotal =
        amountInTarget(
          Number(budget.total_amount),
          budget.currency_id,
          range.end,
        ) ?? 0;
      const budgetUsed =
        amountInTarget(spent, budget.currency_id, range.end) ?? 0;
      return { ...budget, budgetTotal, budgetUsed };
    })
    .slice(0, 3);

  const activeGoals = data.goals
    .filter((goal) => goal.status.toLowerCase() !== "completed")
    .map((goal) => ({
      ...goal,
      reportTarget:
        amountInTarget(
          Number(goal.target_amount),
          goal.currency_id,
          range.end,
        ) ?? 0,
      reportCurrent:
        amountInTarget(
          Number(goal.current_amount),
          goal.currency_id,
          range.end,
        ) ?? 0,
    }))
    .slice(0, 3);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcomingBills = data.bills
    .filter(
      (bill) => !bill.is_paid && parseDate(bill.due_date) >= today,
    )
    .sort((left, right) => left.due_date.localeCompare(right.due_date));
  const latestTransactions = [...data.transactions]
    .sort((left, right) => right.transaction_date.localeCompare(left.transaction_date))
    .slice(0, 5);

  return {
    range,
    currencyCode,
    currencySymbol,
    currencyLabel,
    hasValidCurrencyCode,
    balance,
    previousBalance,
    income,
    expenses,
    previousIncome,
    previousExpenses,
    savings,
    savingsRate,
    trendLabels,
    balanceTrend,
    incomeTrend: runningTotal(dailyIncome),
    expenseTrend: runningTotal(dailyExpenses),
    previousExpenseTrend: runningTotal(previousDailyExpenses),
    buckets,
    slices,
    categoryRows,
    activeBudgets,
    activeGoals,
    upcomingBills,
    latestTransactions,
    /** Transactions left out of the totals, because their currency has no exchange rate. */
    withoutRate,
  };
}

export type Report = ReturnType<typeof buildReport>;
