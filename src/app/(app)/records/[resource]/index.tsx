import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { toneColors } from "@/components/feature-grid";
import { useShowMore } from "@/components/show-more";
import { Banner, Card, Chevron, Chip, Empty, IconButton, IconTile, Input, Loading, Progress, Row, Screen, Txt } from "@/components/ui";
import { getStorageUrl } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/query";
import { useRecordOptions } from "@/lib/record-options";
import { recordResources, type RecordRow } from "@/lib/records";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { Image } from "expo-image";

/** Screens that belong together, one tap apart. */
const siblings: string[][] = [
  ["goals", "contributions"],
  ["budgets", "budget-categories"],
  ["categories", "tags", "tag-assignments"],
  ["imports", "imported-rows"],
];

export default function RecordsScreen() {
  const { resource } = useLocalSearchParams<{ resource: string }>();
  if (!recordResources[resource]) {
    return (
      <Screen title="Not found">
        <Empty icon="help" title="Nothing here" text="This page does not exist." />
      </Screen>
    );
  }
  return <RecordList key={resource} resource={resource} />;
}

function RecordList({ resource }: { resource: string }) {
  const definition = recordResources[resource];
  const { colors } = useTheme();
  const user = useUser();
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useQuery<RecordRow[]>(definition.key, definition.list);
  const { label } = useRecordOptions(resource);
  const rows = (data ?? []).filter((row) => !definition.ownerScoped || Number(row.user_id) === user.id);
  const described = rows.map((row) => ({ row, ...definition.describe(row, (field) => label(field, row[field])) }));
  const query = search.trim().toLowerCase();
  const found = described.filter((item) => !query || `${item.title} ${item.subtitle ?? ""}`.toLowerCase().includes(query));
  const { shown, more, reset } = useShowMore(found);
  const [color, background] = toneColors(colors, definition.tone);
  const add = () => router.push({ pathname: "/records/[resource]/form", params: { resource } });
  const group = siblings.find((items) => items.includes(resource));

  return (
    <Screen title={definition.title} right={<IconButton icon="add" label={`Add ${definition.one}`} color="tintText" background={colors.tint} onPress={add} />} refreshing={loading} onRefresh={reload}>
      {group && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {group.map((item) => (
            <Chip key={item} label={recordResources[item].title} selected={item === resource} onPress={() => item !== resource && router.replace({ pathname: "/records/[resource]", params: { resource: item } })} />
          ))}
        </View>
      )}
      <Txt size={14} color="muted">{definition.description}</Txt>
      {error && <Banner text={error} action={{ label: "Try again", onPress: () => void reload() }} />}
      {rows.length > 8 && (
        <Input
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            reset();
          }}
          placeholder={`Search ${rows.length} records`}
          accessibilityLabel="Search"
          autoCorrect={false}
        />
      )}
      {!data ? (
        !error && <Loading />
      ) : rows.length === 0 ? (
        <Card padded={false}>
          <Empty icon={definition.icon} title={`No ${definition.title.toLowerCase()} yet`} text={definition.description} action={{ label: `Add ${definition.one}`, onPress: add }} />
        </Card>
      ) : found.length === 0 ? (
        <Txt color="muted" center style={{ padding: 24 }}>Nothing matches “{search.trim()}”.</Txt>
      ) : (
        <Card padded={false}>
          {shown.map((item, index) => {
            const logo = resource === "institutions" ? getStorageUrl(item.row.logo as string | null) : null;
            const saved = resource === "goals" ? Number(item.row.current_amount) : null;
            return (
              <View key={item.row.id}>
                <Row
                  first={index === 0}
                  onPress={() => router.push({ pathname: "/records/[resource]/form", params: { resource, id: item.row.id } })}
                  left={
                    logo ? (
                      <Image source={logo} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.sunken }} />
                    ) : (
                      <View>
                        <IconTile icon={item.done ? "checkmark" : definition.icon} emoji={item.emoji} color={item.done ? colors.green : color} background={item.done ? colors.greenTint : background} />
                        {item.color && <View style={{ position: "absolute", right: -2, bottom: -2, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.surface, backgroundColor: item.color }} />}
                      </View>
                    )
                  }
                  title={item.title}
                  subtitle={item.subtitle}
                  right={item.value ? <Txt weight="semibold" numeric>{item.value}</Txt> : <Chevron />}
                />
                {saved !== null && (
                  <View style={{ paddingLeft: 72, paddingRight: 16, paddingBottom: 14, gap: 4 }}>
                    <Progress label={`${item.title} progress`} value={saved / Math.max(0.01, Number(item.row.target_amount))} color={colors.income} />
                    <Txt size={13} color="muted" numeric>{formatNumber(saved)} saved · {Math.floor((saved / Math.max(0.01, Number(item.row.target_amount))) * 100)}%</Txt>
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      )}
      {more}
    </Screen>
  );
}
