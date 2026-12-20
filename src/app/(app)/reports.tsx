import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { BarChart, Donut, LineChart, SpendingCalendar } from "@/components/charts";
import { Banner, Card, Chevron, Empty, IconButton, IconTile, Loading, Progress, Row, Screen, SectionTitle, Segmented, tap, Txt } from "@/components/ui";
import { formatAccountMoney } from "@/lib/accounts";
import type { FinancialAccount } from "@/lib/api";
import { parseRecordDate } from "@/lib/dates";
import { shareTransactions } from "@/lib/export-csv";
import { dayMonth, formatNumber, LONG_MONTHS } from "@/lib/format";
import { useQuery } from "@/lib/query";
import { buildReport, changeLabel, fetchOverview, periodName, type Period } from "@/lib/report";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

export default function ReportsScreen() {
  const { colors } = useTheme();
  const user = useUser();
  const { data, error, loading, reload } = useQuery(`overview:${user.id}`, () => fetchOverview(user.id));
  const [period, setPeriod] = useState<Period>("month");
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [chosenDay, setChosenDay] = useState<number | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const report = data && buildReport(data, period, user.settings?.default_currency_id, colors);

  if (!data || !report) {
    return <Screen title="Reports" refreshing={loading} onRefresh={reload}>{error ? <Banner text={error} action={{ label: "Try again", onPress: () => void reload() }} /> : <Loading />}</Screen>;
  }

  const currency = data.currencies.find((item) => item.code.trim().toUpperCase() === report.currencyCode);
  const money = (amount: number) => (currency ? formatAccountMoney(amount, { currency } as FinancialAccount) : `${report.currencySymbol}${formatNumber(amount, 2)}`);
  const signed = (amount: number) => `${amount > 0 ? "+" : ""}${money(amount)}`;
  const start = report.range.start;
  const inRange = data.transactions.filter((item) => {
    const date = parseRecordDate(item.transaction_date);
    return date >= report.range.start && date <= report.range.end;
  });
  const day = chosenDay !== null ? report.buckets[chosenDay - 1] : undefined;

  function exportCsv() {
    setExportError(null);
    shareTransactions(inRange, data!.accounts, data!.categories).catch(() => setExportError("The file could not be shared from this phone."));
  }

  const flow = [
    { label: "Money in", amount: report.income, previous: report.previousIncome, icon: "arrow-down" as const, color: colors.green, background: colors.greenTint },
    { label: "Money out", amount: report.expenses, previous: report.previousExpenses, icon: "arrow-up" as const, color: colors.tintText, background: colors.tint },
  ];

  return (
    <Screen title="Reports" right={<IconButton icon="share-outline" label="Export CSV" onPress={exportCsv} />} refreshing={loading} onRefresh={reload}>
      <Segmented
        value={period}
        onChange={(next) => {
          setPeriod(next);
          setChosenDay(null);
        }}
        options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]}
      />
      {(exportError ?? error) && <Banner text={(exportError ?? error)!} />}

      {report.withoutRate > 0 && <Banner tone="info" text={`${report.withoutRate} ${report.withoutRate === 1 ? "transaction is" : "transactions are"} left out, because there is no saved exchange rate to ${report.currencyLabel}.`} />}

      <Card style={{ gap: 14 }}>
        <View>
          <Txt size={13} color="muted">Balance in {report.currencyLabel}</Txt>
          <Txt size={30} weight="semibold" numeric numberOfLines={1} adjustsFontSizeToFit color={report.balance < 0 ? "red" : "text"}>{money(report.balance)}</Txt>
          <Txt size={13} color="muted" numeric>{signed(report.balance - report.previousBalance)} {periodName(period)}</Txt>
        </View>
        <LineChart key={period} label={`Balance ${periodName(period)}, now ${money(report.balance)}`} format={money} labels={report.trendLabels} series={[{ key: "balance", label: "Balance", color: colors.balance, values: report.balanceTrend, area: true }]} />
      </Card>

      <View style={{ flexDirection: "row", gap: 10 }}>
        {flow.map((item) => (
          <Card key={item.label} style={{ flex: 1, gap: 8, padding: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <IconTile icon={item.icon} color={item.color} background={item.background} size={30} />
              <Txt size={14} color="secondary">{item.label}</Txt>
            </View>
            <Txt size={19} weight="semibold" numeric numberOfLines={1} adjustsFontSizeToFit>{money(item.amount)}</Txt>
            <Txt size={12} color="muted">{changeLabel(item.amount, item.previous)}</Txt>
          </Card>
        ))}
      </View>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconTile icon="leaf" color={report.savings < 0 ? colors.red : colors.green} background={report.savings < 0 ? colors.redTint : colors.greenTint} />
        <View style={{ flex: 1 }}>
          <Txt size={13} color="muted">Kept {periodName(period)}</Txt>
          <Txt size={18} weight="semibold" numeric>{signed(report.savings)}</Txt>
        </View>
        {report.income > 0 && <Txt size={14} color="secondary" numeric>{Math.round(report.savingsRate)}% of money in</Txt>}
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionTitle title="In and out" />
        <LineChart key={period} label={`Money in and out ${periodName(period)}`} format={money} labels={report.trendLabels} series={[{ key: "income", label: "In", color: colors.income, values: report.incomeTrend }, { key: "expense", label: "Out", color: colors.expense, values: report.expenseTrend }]} />
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionTitle title={period === "year" ? "Spending by month" : "Spending by day"} />
        <BarChart key={period} label={`Spending ${periodName(period)}: ${money(report.expenses)}`} format={money} empty={`Nothing spent ${periodName(period)}.`} bars={report.buckets.map((bucket) => ({ ...bucket, total: bucket.expense }))} />
      </Card>

      {period === "month" && (
        <Card style={{ gap: 12 }}>
          <SectionTitle title={`${LONG_MONTHS[start.getMonth()]} spending`} />
          <SpendingCalendar year={start.getFullYear()} month={start.getMonth()} values={report.buckets.map((bucket) => bucket.expense)} format={money} selected={chosenDay} onSelect={(next) => { tap(); setChosenDay(next === chosenDay ? null : next); }} />
          {day && (
            <View style={{ backgroundColor: colors.sunken, borderRadius: 14, padding: 14, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Txt size={14} weight="semibold">{day.fullLabel}</Txt>
                <Txt size={14} weight="semibold" numeric>{money(day.expense)}</Txt>
              </View>
              {day.segments.map((segment) => (
                <View key={segment.key} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: segment.color }} />
                  <Txt size={14} color="secondary" style={{ flex: 1 }}>{segment.label}</Txt>
                  <Txt size={14} numeric>{money(segment.value)}</Txt>
                </View>
              ))}
              {day.segments.length === 0 && <Txt size={14} color="muted">Nothing spent.</Txt>}
            </View>
          )}
        </Card>
      )}

      <Card style={{ gap: 16 }}>
        <SectionTitle title="Where money goes" />
        {report.slices.length === 0 ? (
          <Txt size={14} color="muted" center style={{ paddingVertical: 20 }}>Nothing spent {periodName(period)}.</Txt>
        ) : (
          <>
            <Donut slices={report.slices} label={report.slices.map((slice) => `${slice.label}: ${money(slice.value)}`).join(", ")}>
              <View style={{ width: 112, alignItems: "center" }}>
                <Txt size={12} color="muted">Spent</Txt>
                <Txt size={18} weight="semibold" numeric numberOfLines={1} adjustsFontSizeToFit>{money(report.expenses)}</Txt>
              </View>
            </Donut>
            <View>
              {report.categoryRows.map((row, index) => {
                const isOpen = openCategory === row.key;
                const share = report.expenses > 0 ? row.amount / report.expenses : 0;
                return (
                  <View key={row.key} style={{ borderTopWidth: index ? 1 : 0, borderTopColor: colors.sunken }}>
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => { tap(); setOpenCategory(isOpen ? null : row.key); }} style={{ paddingVertical: 12, gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: row.color }} />
                        <Txt weight="medium" style={{ flex: 1 }} numberOfLines={1}>{row.name}</Txt>
                        <Txt size={13} color="muted" numeric>{Math.round(share * 100)}%</Txt>
                        <Txt weight="semibold" numeric>{money(row.amount)}</Txt>
                        <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
                      </View>
                      <Progress label={`${row.name} share`} value={share} color={row.color} />
                    </Pressable>
                    {isOpen && (
                      <View style={{ paddingBottom: 12, paddingLeft: 20, gap: 6 }}>
                        {row.subcategories.length > 1 && row.subcategories.map((item) => (
                          <View key={item.name} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                            <Txt size={14} weight="medium" color="secondary">{item.name} · {item.count}</Txt>
                            <Txt size={14} weight="medium" numeric>{money(item.amount)}</Txt>
                          </View>
                        ))}
                        {row.latest.map(({ transaction, amount }) => (
                          <View key={transaction.id} style={{ flexDirection: "row", gap: 10 }}>
                            <Txt size={14} color="muted" style={{ width: 54 }}>{dayMonth(parseRecordDate(transaction.transaction_date))}</Txt>
                            <Txt size={14} color="secondary" numberOfLines={1} style={{ flex: 1 }}>{transaction.description || row.name}</Txt>
                            <Txt size={14} numeric>{money(amount)}</Txt>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}
      </Card>

      {report.activeBudgets.length > 0 && (
        <Card style={{ gap: 14 }}>
          <SectionTitle title="Budgets" action={{ label: "See all", onPress: () => router.push({ pathname: "/records/[resource]", params: { resource: "budgets" } }) }} />
          {report.activeBudgets.map((budget) => {
            const used = budget.budgetTotal > 0 ? budget.budgetUsed / budget.budgetTotal : 0;
            return (
              <View key={budget.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Txt weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{budget.name}</Txt>
                  <Txt size={14} color="secondary" numeric>{money(budget.budgetUsed)} of {money(budget.budgetTotal)}</Txt>
                </View>
                <Progress label={`${budget.name} used`} value={used} color={used > 1 ? colors.red : used > 0.8 ? colors.amberBar : colors.income} />
                {used > 1 && <Txt size={13} color="red">Over by {money(budget.budgetUsed - budget.budgetTotal)}</Txt>}
              </View>
            );
          })}
        </Card>
      )}
      {report.activeGoals.length > 0 && (
        <Card style={{ gap: 14 }}>
          <SectionTitle title="Savings goals" action={{ label: "See all", onPress: () => router.push({ pathname: "/records/[resource]", params: { resource: "goals" } }) }} />
          {report.activeGoals.map((goal) => (
            <View key={goal.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Txt weight="medium" numberOfLines={1} style={{ flexShrink: 1 }}>{goal.name}</Txt>
                <Txt size={14} color="secondary" numeric>{money(goal.reportCurrent)} of {money(goal.reportTarget)}</Txt>
              </View>
              <Progress label={`${goal.name} saved`} value={goal.reportTarget > 0 ? goal.reportCurrent / goal.reportTarget : 0} color={colors.income} />
            </View>
          ))}
        </Card>
      )}
      {data.transactions.length === 0 && (
        <Card padded={false}>
          <Empty icon="pie-chart" title="Nothing to report yet" text="Add transactions to see where your money goes." />
        </Card>
      )}
      <Card padded={false}>
        <Row first title="AI insights" subtitle="What to do with these numbers" left={<IconTile icon="bulb" color={colors.violet} background={colors.violetTint} />} right={<Chevron />} onPress={() => router.push("/insights")} />
      </Card>
    </Screen>
  );
}
