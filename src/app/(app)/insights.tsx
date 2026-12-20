import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Robot } from "@/components/brand";
import { useShowMore } from "@/components/show-more";
import { useToast } from "@/components/toast";
import { Banner, Button, Card, Loading, Screen, Sheet, tap, Txt } from "@/components/ui";
import { aiApi, errorMessage, type AiInsight } from "@/lib/api";
import { confirm } from "@/lib/confirm";
import { parseRecordDate } from "@/lib/dates";
import { dayMonth } from "@/lib/format";
import { insightParts } from "@/lib/insights";
import { refreshQueries, useQuery } from "@/lib/query";
import { useTheme } from "@/lib/theme";

function Priority({ insight }: { insight: AiInsight }) {
  const { colors } = useTheme();
  const [background, color] = { high: [colors.redTint, colors.red], medium: [colors.amberTint, colors.amber], low: [colors.greenTint, colors.green] }[insight.priority];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ backgroundColor: background, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 }}>
        <Txt size={12} weight="semibold" color={color}>{{ high: "High", medium: "Medium", low: "Low" }[insight.priority]} priority</Txt>
      </View>
      <Txt size={13} color="muted" style={{ textTransform: "capitalize" }}>{insight.insight_type.replaceAll("_", " ")}</Txt>
    </View>
  );
}

export default function InsightsScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const { data, error, loading, reload, update } = useQuery("insights", aiApi.insights);
  const insights = data?.data ?? [];
  const { shown, more } = useShowMore(insights);
  const [openId, setOpenId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const open = insights.find((insight) => insight.id === openId);
  const parts = open && insightParts(open.content);

  async function generate() {
    setGenerating(true);
    setProblem(null);
    try {
      await aiApi.generateInsights();
      await reload();
      refreshQueries();
      toast({ text: "Your new recommendations are ready" });
    } catch (caught) {
      setProblem(errorMessage(caught, "Unable to generate financial insights."));
    } finally {
      setGenerating(false);
    }
  }

  function show(insight: AiInsight) {
    tap();
    setProblem(null);
    setOpenId(insight.id);
    if (insight.is_read) return;
    // Opening it is reading it.
    aiApi
      .markInsightRead(insight.id)
      .then((read) => update((current) => ({ ...current, data: current.data.map((item) => (item.id === read.id ? read : item)) })))
      .catch(() => undefined);
  }

  function remove(insight: AiInsight) {
    setOpenId(null);
    confirm("Remove this insight?", insight.title, "Remove", () => {
      aiApi
        .deleteInsight(insight.id)
        .then(() => update((current) => ({ ...current, data: current.data.filter((item) => item.id !== insight.id) })))
        .catch((caught: unknown) => setProblem(errorMessage(caught, "Unable to remove this insight.")));
    });
  }

  return (
    <Screen title="AI insights" refreshing={loading} onRefresh={reload}>
      <View style={{ borderRadius: 24, borderWidth: 1, borderColor: colors.tintBorder, backgroundColor: colors.tint, padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Robot size={52} />
          <Txt size={14} color="secondary" style={{ flex: 1 }}>Observations and practical next steps from your budgets, spending, bills, and savings.</Txt>
        </View>
        <Button label={generating ? "Looking at your records…" : "Generate insights"} icon="sparkles" busy={generating} onPress={() => void generate()} />
        <Button label="Ask the AI assistant" kind="quiet" onPress={() => router.push("/ai")} style={{ minHeight: 36 }} />
      </View>
      {(problem ?? error) && <Banner text={(problem ?? error)!} />}
      {!data && !error && <Loading />}
      {data && insights.length === 0 && <Txt color="muted" center style={{ padding: 20 }}>No insights yet. Generate a review to get advice based on your latest activity.</Txt>}
      {shown.map((insight) => (
        <Pressable key={insight.id} accessibilityRole="button" accessibilityLabel={`${insight.title}${insight.is_read ? "" : ", unread"}`} onPress={() => show(insight)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Txt size={16} weight="semibold" style={{ flex: 1 }}>{insight.title}</Txt>
              {!insight.is_read && <View style={{ width: 10, height: 10, borderRadius: 5, marginTop: 7, backgroundColor: colors.primary }} />}
            </View>
            <Priority insight={insight} />
            <Txt size={14} color="secondary" numberOfLines={3}>{insightParts(insight.content).observation}</Txt>
          </Card>
        </Pressable>
      ))}
      {more}

      <Sheet open={Boolean(open)} onClose={() => setOpenId(null)} title="Insight">
        {open && parts && (
          <>
            <View style={{ gap: 10 }}>
              <Txt size={21} weight="semibold">{open.title}</Txt>
              <Priority insight={open} />
              <Txt size={13} color="muted">
                {open.period_start || open.period_end
                  ? `Period: ${[open.period_start, open.period_end].map((value) => (value ? dayMonth(parseRecordDate(value)) : "—")).join(" to ")}`
                  : `Created ${dayMonth(new Date(open.created_at))}`}
              </Txt>
            </View>
            <View style={{ backgroundColor: colors.sunken, borderRadius: 18, padding: 16, gap: 6 }}>
              <Txt size={14} weight="semibold">What we noticed</Txt>
              <Txt color="secondary">{parts.observation || open.content}</Txt>
            </View>
            <View style={{ backgroundColor: colors.tint, borderRadius: 18, borderWidth: 1, borderColor: colors.tintBorder, padding: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Ionicons name="sparkles" size={16} color={colors.tintText} />
                <Txt size={14} weight="semibold" color="tintText">A practical next step</Txt>
              </View>
              <Txt color="secondary">{parts.recommendation}</Txt>
            </View>
            <Button label="Remove insight" icon="trash-outline" kind="danger" onPress={() => remove(open)} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}
