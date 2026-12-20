import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Robot } from "@/components/brand";
import { useShowMore } from "@/components/show-more";
import { useToast } from "@/components/toast";
import { Banner, Empty, IconButton, Loading, Sheet, tap, Txt, Button } from "@/components/ui";
import { aiApi, errorMessage, type AiConversation, type AiMessage } from "@/lib/api";
import { confirm } from "@/lib/confirm";
import { dateAndTime } from "@/lib/format";
import { useAppStatus } from "@/lib/app-status";
import { useAndroidKeyboardOpen, useKeyboardHeight } from "@/lib/keyboard";
import { useQuery } from "@/lib/query";
import { fonts, useTheme } from "@/lib/theme";

type ChatMessage = AiMessage & { sendStatus?: "sending" | "failed" };

const suggestions = ["How can I reduce my spending this month?", "How are my savings goals progressing?", "What bills are coming up soon?"];

/** Shows **bold** and lists from the answer without their marks. */
function Answer({ content }: { content: string }) {
  const text = content.replace(/^#{1,6}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "•  ");
  return (
    <Txt size={15} selectable>
      {text.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <Txt key={index} size={15} weight="semibold">{part}</Txt> : part))}
    </Txt>
  );
}

export default function AiScreen() {
  const { colors, name } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { ai_enabled: aiEnabled } = useAppStatus();
  const keyboard = useKeyboardHeight();
  const androidKeyboard = useAndroidKeyboardOpen();
  const tabBarHeight = 57 + Math.max(insets.bottom - 6, 6);
  const conversations = useQuery("ai:conversations", aiApi.conversations);
  const { shown, more } = useShowMore(conversations.data ?? []);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Goes up when the user changes the chat, so an older answer cannot undo it. */
  const chat = useRef(0);
  const messageIds = useRef(0);
  const list = useRef<ComponentRef<typeof FlatList<ChatMessage>>>(null);

  async function openConversation(conversation: AiConversation) {
    const opened = ++chat.current;
    setHistoryOpen(false);
    setError(null);
    setConversationId(conversation.id);
    setMessages([]);
    setSending(false);
    setOpening(true);
    try {
      const loaded = await aiApi.conversation(conversation.id);
      if (opened === chat.current) setMessages(loaded.messages ?? []);
    } catch (caught) {
      if (opened === chat.current) setError(errorMessage(caught, "Unable to open this conversation."));
    } finally {
      if (opened === chat.current) setOpening(false);
    }
  }

  function newConversation() {
    chat.current += 1;
    setHistoryOpen(false);
    setConversationId(null);
    setMessages([]);
    setSending(false);
    setOpening(false);
    setError(null);
  }

  async function send(content: string, failed?: ChatMessage) {
    const text = content.trim();
    if (!text || sending) return;
    tap();
    const current = chat.current;
    const message: ChatMessage = failed
      ? { ...failed, sendStatus: "sending" }
      : { id: -++messageIds.current, conversation_id: conversationId ?? 0, role: "user", content: text, created_at: new Date().toISOString(), sendStatus: "sending" };
    setSending(true);
    setError(null);
    if (!failed) setDraft("");
    setMessages((before) => [...before.filter((item) => item.id !== message.id), message]);
    try {
      const result = await aiApi.sendMessage(text, conversationId ?? undefined);
      conversations.update((before) => [result.conversation, ...before.filter((item) => item.id !== result.conversation.id)]);
      if (current !== chat.current) return;
      setConversationId(result.conversation.id);
      setMessages((before) => [...before.filter((item) => item.id !== message.id), result.user_message, result.assistant_message]);
    } catch (caught) {
      if (current !== chat.current) return;
      setMessages((before) => before.map((item) => (item.id === message.id ? { ...item, sendStatus: "failed" } : item)));
      setError(errorMessage(caught, "Unable to send your message."));
    } finally {
      if (current === chat.current) setSending(false);
    }
  }

  function removeConversation(conversation: AiConversation) {
    setHistoryOpen(false);
    confirm("Delete this conversation?", conversation.title ?? "It cannot be brought back.", "Delete", () => {
      aiApi
        .deleteConversation(conversation.id)
        .then(() => {
          conversations.update((before) => before.filter((item) => item.id !== conversation.id));
          if (conversation.id === conversationId) newConversation();
          toast({ text: "Conversation deleted" });
        })
        .catch((caught: unknown) => setError(errorMessage(caught)));
    });
  }

  if (!aiEnabled) {
    return (
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.background }}>
        <Empty icon="sparkles" title="Sansom AI is off" text="The AI assistant is turned off right now. Please try again later." />
      </View>
    );
  }

  const shownMessages = messages.filter((message) => message.role !== "system");
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: androidKeyboard ? insets.bottom : Math.max(0, keyboard - tabBarHeight) }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: 10, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
        <Robot size={38} />
        <View style={{ flex: 1 }}>
          <Txt accessibilityRole="header" size={17} weight="semibold">Sansom AI</Txt>
          <Txt size={12} color="muted" numberOfLines={1}>AI can make mistakes</Txt>
        </View>
        <IconButton icon="bulb-outline" label="AI insights" onPress={() => router.push("/insights")} />
        <IconButton icon="time-outline" label="Earlier conversations" onPress={() => setHistoryOpen(true)} />
        <IconButton icon="create-outline" label="New conversation" onPress={newConversation} />
      </View>

      <FlatList
        ref={list}
        data={shownMessages}
        keyExtractor={(message) => String(message.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => shownMessages.length > 0 && list.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
        ListEmptyComponent={
          opening ? (
            <Loading />
          ) : conversationId ? undefined : (
            <View style={{ flex: 1, justifyContent: "center", gap: 14, paddingVertical: 24 }}>
              <View style={{ alignItems: "center", gap: 10, marginBottom: 8 }}>
                <Robot size={84} />
                <Txt size={21} weight="semibold" center>What would you like to know?</Txt>
                <Txt size={14} color="muted" center>Your recent finance records are processed by your configured AI model to answer.</Txt>
              </View>
              {suggestions.map((text) => (
                <Pressable key={text} accessibilityRole="button" onPress={() => void send(text)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.tint : colors.surface })}>
                  <Txt weight="medium" style={{ flex: 1 }}>{text}</Txt>
                  <Ionicons name="arrow-forward" size={18} color={colors.tintText} />
                </Pressable>
              ))}
            </View>
          )
        }
        renderItem={({ item }) => {
          const mine = item.role === "user";
          return (
            <View style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 4 }}>
              <View style={{ maxWidth: mine ? "84%" : "94%", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 20, borderBottomRightRadius: mine ? 6 : 20, borderBottomLeftRadius: mine ? 20 : 6, backgroundColor: mine ? "#c2410c" : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.border, opacity: item.sendStatus === "sending" ? 0.75 : 1 }}>
                {mine ? <Txt size={15} color="#ffffff" selectable>{item.content}</Txt> : <Answer content={item.content} />}
              </View>
              {item.sendStatus === "failed" && (
                <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void send(item.content, item)}>
                  <Txt size={13} weight="semibold" color="red">Not sent. Tap to try again</Txt>
                </Pressable>
              )}
            </View>
          );
        }}
        ListFooterComponent={
          sending ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Robot size={26} />
              <Txt size={14} color="muted">Looking at your records…</Txt>
            </View>
          ) : undefined
        }
      />

      <View style={{ paddingHorizontal: 12, paddingVertical: 10, gap: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface }}>
        {error && <Banner text={error} />}
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={4000}
            accessibilityLabel="Your question"
            placeholder="Ask about your money…"
            placeholderTextColor={colors.muted}
            selectionColor={colors.primary}
            keyboardAppearance={name}
            maxFontSizeMultiplier={1.3}
            style={{ flex: 1, maxHeight: 130, minHeight: 46, borderRadius: 23, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.text }}
          />
          <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!draft.trim() || sending} onPress={() => void send(draft)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", opacity: !draft.trim() || sending ? 0.4 : 1 }}>
            <Ionicons name="arrow-up" size={22} color={colors.onPrimary} />
          </Pressable>
        </View>
      </View>

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Earlier conversations">
        {conversations.error && <Banner text={conversations.error} />}
        {!conversations.data && !conversations.error && <Loading />}
        {conversations.data?.length === 0 && <Txt color="muted" center style={{ padding: 24 }}>Your conversations will show up here.</Txt>}
        <View>
          {shown.map((conversation) => (
            <View key={conversation.id} style={{ flexDirection: "row", alignItems: "center", borderRadius: 14, paddingLeft: 12, backgroundColor: conversation.id === conversationId ? colors.tint : "transparent" }}>
              <Pressable accessibilityRole="button" onPress={() => void openConversation(conversation)} style={{ flex: 1, minHeight: 58, justifyContent: "center" }}>
                <Txt weight="medium" numberOfLines={1}>{conversation.title || "Conversation"}</Txt>
                <Txt size={13} color="muted">{dateAndTime(conversation.updated_at)}</Txt>
              </Pressable>
              <IconButton icon="trash-outline" label={`Delete ${conversation.title ?? "conversation"}`} color="muted" onPress={() => removeConversation(conversation)} />
            </View>
          ))}
        </View>
        {more}
        <Button label="New conversation" icon="add" onPress={newConversation} />
      </Sheet>
    </View>
  );
}
