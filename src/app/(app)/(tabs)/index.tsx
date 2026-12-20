import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useIsFocused, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AccountCard } from "@/components/account-card";
import { Avatar } from "@/components/avatar";
import { Robot } from "@/components/brand";
import { FeatureGrid } from "@/components/feature-grid";
import { Money } from "@/components/money";
import { TransactionRow } from "@/components/transaction-row";
import { Banner, Card, Empty, GUTTER, IconButton, IconTile, Loading, Row, SectionTitle, tap, Txt, type IconName } from "@/components/ui";
import { aiApi, billRemindersApi, notificationsApi, type BillReminder } from "@/lib/api";
import { accountMovements, formatAccountMoney } from "@/lib/accounts";
import { currencyTotals, useAccounts, useCategories, useTransactions } from "@/lib/data";
import { localDateKey, parseRecordDate } from "@/lib/dates";
import { useAppStatus, type AppControl } from "@/lib/app-status";
import { homeFeatures } from "@/lib/features";
import { dayMonth, formatNumber } from "@/lib/format";
import { insightParts } from "@/lib/insights";
import { useQuery } from "@/lib/query";
import { useUser } from "@/lib/session";
import { readStored, writeStored } from "@/lib/storage";
import { useTheme } from "@/lib/theme";

const HIDDEN_KEY = "sansom_hide_balance";

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

const actions: { label: string; icon: IconName; href: Href; control?: AppControl }[] = [
  { label: "Money in", icon: "arrow-down", href: { pathname: "/add", params: { type: "income" } } },
  { label: "Money out", icon: "arrow-up", href: { pathname: "/add", params: { type: "expense" } } },
  { label: "Transfer", icon: "swap-horizontal", href: { pathname: "/add", params: { type: "transfer" } } },
  { label: "Upload", icon: "cloud-upload", href: "/scan", control: "import_enabled" },
];

function dueText(bill: BillReminder): string {
  const today = parseRecordDate(localDateKey()).getTime();
  const days = Math.round((parseRecordDate(bill.due_date).getTime() - today) / 86_400_000);
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  return days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due in ${days} days`;
}

export default function Home() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const user = useUser();
  const accounts = useAccounts();
  const transactions = useTransactions(user.id);
  const categories = useCategories(user.id);
  const bills = useQuery("records:bills", billRemindersApi.list);
  const unread = useQuery("notifications:unread", async () => (await notificationsApi.list()).meta.unread_count);
  const insights = useQuery("insights", aiApi.insights);
  const [hidden, setHidden] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const focused = useIsFocused();
  const status = useAppStatus();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    void readStored(HIDDEN_KEY).then((value) => setHidden(value === "yes"));
  }, []);

  const defaultCurrencyId = user.settings?.default_currency_id;
  const totals = currencyTotals(accounts.data ?? [], defaultCurrencyId);
  const [main, ...others] = totals;
  const activeAccounts = (accounts.data ?? []).filter((account) => account.is_active);
  const now = new Date();
  const month = main
    ? activeAccounts
        .filter((account) => account.currency_id === main.account.currency_id)
        .flatMap((account) => accountMovements(account, transactions.data ?? []))
        .filter(({ transaction, date }) => !transaction.type.toLowerCase().includes("transfer") && date <= now && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear())
    : [];
  const moneyIn = month.reduce((sum, { amount }) => sum + Math.max(0, amount), 0);
  const moneyOut = month.reduce((sum, { amount }) => sum + Math.max(0, -amount), 0);
  const dueBills = (bills.data ?? [])
    .filter((bill) => bill.user_id === user.id && !bill.is_paid)
    .sort((left, right) => left.due_date.localeCompare(right.due_date))
    .slice(0, 3);
  const insight = insights.data?.data.find((item) => !item.is_read) ?? insights.data?.data[0];
  const latest = (transactions.data ?? []).slice(0, 5);
  const error = accounts.error ?? transactions.error;

  async function refresh() {
    setRefreshing(true);
    await Promise.all([accounts, transactions, categories, bills, unread, insights].map((query) => query.reload()));
    setRefreshing(false);
  }

  const soft = "#ffedd5";
  return (
    <View style={{ flex: 1 }}>
      {/* The top is orange until it is scrolled away. Other screens choose their own colour. */}
      {focused && <StatusBar style={scrolled && colors.background === "#f8fafc" ? "dark" : "light"} />}
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        scrollEventThrottle={64}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 230)}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor="#ffffff" colors={[colors.primary]} progressViewOffset={insets.top} onRefresh={() => void refresh()} />}
      >
        {/* Fills the gap that shows when the page is pulled down. */}
        <View style={{ position: "absolute", top: -600, left: 0, right: 0, height: 600, backgroundColor: colors.hero[0] }} />
        <LinearGradient colors={colors.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: insets.top + 10, paddingHorizontal: GUTTER, paddingBottom: 74, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={() => router.push("/profile")}>
              <Avatar user={user} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Txt size={13} color={soft}>{greeting()}</Txt>
              <Txt size={17} weight="semibold" color="#ffffff" numberOfLines={1}>{user.name}</Txt>
            </View>
            <IconButton icon="notifications-outline" label="Notifications" color="#ffffff" background="rgba(255,255,255,0.16)" badge={unread.data} onPress={() => router.push("/notifications")} />
          </View>

          <View style={{ marginTop: 22, minHeight: 112 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              <Txt size={14} color={soft}>{main ? `Total in ${main.account.currency?.code ?? "your accounts"}` : "Total balance"}</Txt>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hidden ? "Show balances" : "Hide balances"}
                hitSlop={10}
                style={{ padding: 6 }}
                onPress={() => {
                  tap();
                  setHidden(!hidden);
                  void writeStored(HIDDEN_KEY, hidden ? null : "yes");
                }}
              >
                <Ionicons name={hidden ? "eye-off-outline" : "eye-outline"} size={18} color={soft} />
              </Pressable>
            </View>
            {main ? (
              <>
                <Money amount={main.amount} account={main.account} hidden={hidden} size={38} color="#ffffff" mutedColor={soft} />
                {others.length > 0 && (
                  <Txt size={14} weight="medium" color={soft} numeric numberOfLines={1} style={{ marginTop: 2 }}>
                    {hidden ? "••••" : others.map((total) => `+ ${formatAccountMoney(total.amount, total.account)}`).join("   ")}
                  </Txt>
                )}
                <View style={{ flexDirection: "row", gap: 18, marginTop: 10 }}>
                  {[
                    { label: "in this month", amount: moneyIn, icon: "arrow-down" as const },
                    { label: "out", amount: moneyOut, icon: "arrow-up" as const },
                  ].map((item) => (
                    <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 }}>
                      <Ionicons name={item.icon} size={14} color="#ffffff" />
                      <Txt size={13} color="#ffffff" numeric numberOfLines={1}>{hidden ? "••••" : formatAccountMoney(item.amount, main.account)} {item.label}</Txt>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <Txt size={20} weight="semibold" color="#ffffff" style={{ marginTop: 6 }}>{accounts.data ? "Add an account to begin" : accounts.error ? "Not available" : "Loading…"}</Txt>
            )}
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: GUTTER, marginTop: -50, gap: 22 }}>
          <Card style={{ flexDirection: "row", paddingVertical: 16, paddingHorizontal: 6, borderRadius: 24 }}>
            {actions.filter(({ control }) => !control || status[control]).map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                onPress={() => {
                  tap();
                  router.push(action.href);
                }}
                style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 7, opacity: pressed ? 0.6 : 1 })}
              >
                <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={action.icon} size={22} color={colors.onPrimary} />
                </View>
                <Txt size={12} weight="semibold" maxFontSizeMultiplier={1.1}>{action.label}</Txt>
              </Pressable>
            ))}
          </Card>
          {status.announcement !== "" && <Banner tone="info" text={status.announcement} />}

          {error && <Banner text={error} action={{ label: "Try again", onPress: () => void refresh() }} />}

          <View style={{ gap: 14 }}>
            <SectionTitle title="Services" action={{ label: "See all", onPress: () => router.push("/menu") }} />
            <FeatureGrid items={homeFeatures} />
          </View>
        </View>

        <View style={{ marginTop: 22, gap: 10 }}>
          <View style={{ paddingHorizontal: GUTTER }}>
            <SectionTitle title="My accounts" action={{ label: "See all", onPress: () => router.push("/accounts") }} />
          </View>
          {activeAccounts.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={Math.min(300, width * 0.76) + 12} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
              {activeAccounts.map((account) => (
                <AccountCard key={account.id} account={account} hidden={hidden} style={{ width: Math.min(300, width * 0.76) }} />
              ))}
            </ScrollView>
          ) : accounts.data ? (
            <Card padded={false} style={{ marginHorizontal: GUTTER }}>
              <Empty icon="wallet" title="No accounts yet" text="Add your cash, bank or savings account to follow its balance." action={{ label: "Add account", onPress: () => router.push({ pathname: "/records/[resource]/form", params: { resource: "accounts" } }) }} />
            </Card>
          ) : (
            !accounts.error && <Loading />
          )}
        </View>

        <View style={{ paddingHorizontal: GUTTER, marginTop: 22, gap: 22 }}>
          {status.ai_enabled && <Pressable accessibilityRole="button" accessibilityLabel="Ask the AI assistant about your money" onPress={() => router.push("/ai")} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <View style={{ borderRadius: 24, borderWidth: 1, borderColor: colors.tintBorder, backgroundColor: colors.tint, padding: 16, gap: 14 }}>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Robot size={48} />
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold" color="tintText">{insight ? insight.title : "Sansom AI"}</Txt>
                  <Txt size={14} color="secondary" numberOfLines={3}>{insight ? insightParts(insight.content).observation : "Ask about your spending, savings and bills, and get clear next steps."}</Txt>
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingRight: 8, minHeight: 46 }}>
                <Txt size={15} color="muted" style={{ flex: 1 }}>Ask about your money…</Txt>
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="arrow-up" size={18} color={colors.onPrimary} />
                </View>
              </View>
            </View>
          </Pressable>}

          {dueBills.length > 0 && (
            <View style={{ gap: 10 }}>
              <SectionTitle title="Bills to pay" action={{ label: "See all", onPress: () => router.push({ pathname: "/records/[resource]", params: { resource: "bills" } }) }} />
              <Card padded={false}>
                {dueBills.map((bill, index) => {
                  const late = parseRecordDate(bill.due_date) < parseRecordDate(localDateKey());
                  const account = (accounts.data ?? []).find((item) => item.currency_id === bill.currency_id);
                  const amount = bill.amount === null ? "" : account ? formatAccountMoney(Number(bill.amount), account) : formatNumber(Number(bill.amount), 2);
                  return (
                    <Row
                      key={bill.id}
                      first={index === 0}
                      onPress={() => router.push({ pathname: "/records/[resource]/form", params: { resource: "bills", id: bill.id } })}
                      left={<IconTile icon="receipt" color={late ? colors.red : colors.amberBar} background={late ? colors.redTint : colors.amberTint} />}
                      title={bill.name}
                      subtitle={`${dueText(bill)} · ${dayMonth(parseRecordDate(bill.due_date))}`}
                      right={<Txt weight="semibold" numeric>{hidden ? "••••" : amount}</Txt>}
                    />
                  );
                })}
              </Card>
            </View>
          )}

          <View style={{ gap: 10 }}>
            <SectionTitle title="Latest transactions" action={{ label: "See all", onPress: () => router.push("/transactions") }} />
            {latest.length > 0 ? (
              <Card padded={false}>
                {latest.map((transaction, index) => (
                  <TransactionRow key={transaction.id} first={index === 0} hidden={hidden} transaction={transaction} accounts={accounts.data ?? []} categories={categories.data ?? []} />
                ))}
              </Card>
            ) : transactions.data ? (
              <Card padded={false}>
                <Empty icon="swap-horizontal" title="Nothing recorded yet" text="Add what you spend or receive, or upload a bank receipt." action={{ label: "Add transaction", onPress: () => router.push("/add") }} />
              </Card>
            ) : (
              !transactions.error && <Loading />
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
