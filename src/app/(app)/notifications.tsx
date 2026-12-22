import * as Linking from "expo-linking";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Banner, Button, Card, Empty, IconButton, Loading, Screen, SectionTitle, ToggleRow, Txt } from "@/components/ui";
import { errorMessage, notificationsApi, type Notification, type NotificationPreferences } from "@/lib/api";
import { dateAndTime } from "@/lib/format";
import { refreshQueries, useQuery } from "@/lib/query";
import { useTheme } from "@/lib/theme";

const preferenceFields = [
  ["email_enabled", "Email notifications", "Receive notification updates by email."],
  ["budget_alerts", "Budget alerts", "Get notified when a budget needs attention."],
  ["savings_reminders", "Savings reminders", "Stay on track with your savings goals."],
  ["monthly_summary", "Monthly summary", "Receive a monthly overview of your finances."],
  ["activity_alerts", "Changes to your records", "Get a message when you add, change or remove an account, goal, bill, budget or other record."],
] as const;

type Loaded = { items: Notification[]; unread: number; total: number; page: number; lastPage: number };

/** The pages read so far, as one list. */
async function loadPages(count: number): Promise<Loaded> {
  const pages = await Promise.all(Array.from({ length: count }, (_, index) => notificationsApi.list(index + 1)));
  const { meta } = pages[0];
  const items = new Map(pages.flatMap((page) => page.data).map((item) => [item.id, item]));
  return { items: [...items.values()], unread: meta.unread_count, total: meta.total, page: count, lastPage: meta.last_page };
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const pages = useRef(1);
  const { data, error, loading, reload, update } = useQuery<Loaded>("notifications", () => loadPages(pages.current));
  const preferences = useQuery<NotificationPreferences>("notifications:preferences", notificationsApi.preferences);
  const [telegramLink, setTelegramLink] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const linked = preferences.data?.telegram_linked;
  const { reload: reloadPreferences } = preferences;
  const checkTelegram = useCallback(() => void reloadPreferences(), [reloadPreferences]);

  useEffect(() => {
    if (!telegramLink || linked) return;
    // Telegram opens over the app; the link is done when the user comes back.
    const timer = setInterval(checkTelegram, 4000);
    const subscription = AppState.addEventListener("change", (state) => state === "active" && checkTelegram());
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [telegramLink, linked, checkTelegram]);

  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (caught) {
      setProblem(errorMessage(caught, fallback));
    } finally {
      setBusy(false);
    }
  }

  const markRead = (item: Notification) =>
    run(async () => {
      const read = await notificationsApi.markRead(item.id);
      update((current) => ({ ...current, unread: Math.max(0, current.unread - 1), items: current.items.map((other) => (other.id === item.id ? read : other)) }));
    }, "Unable to update this notification.");

  const markAllRead = () =>
    run(async () => {
      await notificationsApi.markAllRead();
      const now = new Date().toISOString();
      update((current) => ({ ...current, unread: 0, items: current.items.map((item) => (item.read_at ? item : { ...item, read_at: now })) }));
    }, "Unable to mark notifications as read.");

  const remove = (item: Notification) =>
    run(async () => {
      await notificationsApi.remove(item.id);
      update((current) => ({ ...current, total: current.total - 1, unread: current.unread - (item.read_at ? 0 : 1), items: current.items.filter((other) => other.id !== item.id) }));
      await reload();
    }, "Unable to delete this notification.");

  const changePreference = (key: (typeof preferenceFields)[number][0], value: boolean) =>
    run(async () => {
      preferences.update((current) => ({ ...current, [key]: value }));
      try {
        const saved = await notificationsApi.updatePreferences({ [key]: value });
        preferences.update(() => saved);
      } catch (caught) {
        preferences.update((current) => ({ ...current, [key]: !value }));
        throw caught;
      }
    }, "Unable to save notification preferences.");

  const connectTelegram = () =>
    run(async () => {
      const { bot_link } = await notificationsApi.connectTelegram();
      setTelegramLink(bot_link);
      await Linking.openURL(bot_link);
    }, "Unable to start Telegram linking.");

  const disconnectTelegram = () =>
    run(async () => {
      await notificationsApi.disconnectTelegram();
      setTelegramLink(null);
      refreshQueries();
    }, "Unable to disconnect Telegram.");

  return (
    <Screen title="Notifications" right={Boolean(data?.unread) && <IconButton icon="checkmark-done" label="Mark all as read" color="tintText" onPress={() => void markAllRead()} />} refreshing={loading} onRefresh={reload}>
      {(problem ?? error) && <Banner text={(problem ?? error)!} />}
      {data ? (
        <>
          <Txt size={14} color="muted">You have {data.unread} unread {data.unread === 1 ? "notification" : "notifications"}.</Txt>
          <Card padded={false}>
            {data.items.length === 0 && <Empty icon="notifications" title="You’re all caught up" text="New updates will show up here." />}
            {data.items.map((item, index) => (
              <View key={item.id} style={{ flexDirection: "row", paddingLeft: 16, paddingRight: 6, paddingVertical: 14, gap: 12, borderTopWidth: index ? 1 : 0, borderTopColor: colors.sunken, backgroundColor: item.read_at ? "transparent" : colors.tint }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, marginTop: 7, backgroundColor: item.read_at ? colors.strongBorder : colors.primary }} />
                <Pressable accessibilityRole={item.read_at ? undefined : "button"} accessibilityHint={item.read_at ? undefined : "Marks it as read"} disabled={Boolean(item.read_at) || busy} onPress={() => void markRead(item)} style={{ flex: 1, gap: 3 }}>
                  <Txt weight="semibold">{item.title}</Txt>
                  <Txt size={14} color="secondary">{item.message}</Txt>
                  <Txt size={12} color="muted">{dateAndTime(item.created_at)}</Txt>
                </Pressable>
                <IconButton icon="trash-outline" label={`Delete ${item.title}`} color="muted" onPress={() => !busy && void remove(item)} />
              </View>
            ))}
          </Card>
          {data.page < data.lastPage && (
            <Button
              label="Show more"
              kind="secondary"
              busy={loading}
              onPress={() => {
                pages.current = data.page + 1;
                void reload();
              }}
            />
          )}
        </>
      ) : (
        !error && <Loading />
      )}

      <SectionTitle title="Preferences" />
      <Card style={{ paddingVertical: 4 }}>
        {preferences.data ? preferenceFields.map(([key, title, description], index) => <ToggleRow key={key} first={index === 0} label={title} description={description} value={preferences.data![key]} onChange={(value) => void changePreference(key, value)} />) : <Loading />}
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Txt size={16} weight="semibold">Telegram alerts</Txt>
          <Txt size={14} color="muted">{linked ? "Connected. New Sansom alerts will be sent to your Telegram chat." : "Connect Telegram to receive your Sansom alerts in a private chat."}</Txt>
        </View>
        {linked ? (
          <Button label="Disconnect" kind="secondary" disabled={busy} onPress={() => void disconnectTelegram()} />
        ) : telegramLink ? (
          <Button label="Open Telegram and tap Start" icon="paper-plane" onPress={() => void Linking.openURL(telegramLink)} />
        ) : (
          <Button label="Connect Telegram" icon="paper-plane" kind="secondary" disabled={busy} onPress={() => void connectTelegram()} />
        )}
      </Card>
    </Screen>
  );
}
