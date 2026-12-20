import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { localDateKey } from "@/lib/dates";
import { LONG_MONTHS, WEEKDAYS } from "@/lib/format";
import { useTheme } from "@/lib/theme";
import { Button, IconButton, Input, Sheet, tap, Txt, useInputStyle } from "./ui";

export type Choice = { value: string | number; label: string; detail?: string; metadata?: Record<string, unknown> };

function PickerBox({ text, placeholder, icon, disabled, label, onPress }: { text: string; placeholder: string; icon: "chevron-down" | "calendar-outline"; disabled?: boolean; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const base = useInputStyle();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${text || placeholder}`}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={[base, { flexDirection: "row", alignItems: "center", gap: 8, opacity: disabled ? 0.5 : 1 }]}
    >
      <Txt size={16} color={text ? "text" : "muted"} numberOfLines={1} style={{ flex: 1 }}>{text || placeholder}</Txt>
      <Ionicons name={icon} size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Opens a list to choose from, with a search box when the list is long. */
export function SelectField({
  label,
  value,
  choices,
  onChange,
  placeholder,
  emptyLabel,
  required,
  isDisabled,
}: {
  label: string;
  value: string | number | null;
  choices: Choice[] | undefined;
  onChange: (value: string | number | null) => void;
  placeholder?: string;
  /** Names the empty choice when leaving it empty means something. */
  emptyLabel?: string;
  required?: boolean;
  isDisabled?: (choice: Choice) => boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = choices?.find((choice) => String(choice.value) === String(value ?? ""));
  const query = search.trim().toLowerCase();
  const shown = (choices ?? []).filter((choice) => !query || choice.label.toLowerCase().includes(query));
  const close = () => {
    setOpen(false);
    setSearch("");
  };
  const options: (Choice | null)[] = required || query ? shown : [null, ...shown];
  return (
    <>
      <PickerBox
        label={label}
        text={selected?.label ?? (value !== null && value !== "" ? (choices ? "Unavailable" : "Loading…") : (emptyLabel ?? ""))}
        placeholder={placeholder ?? "Choose"}
        icon="chevron-down"
        onPress={() => setOpen(true)}
      />
      <Sheet open={open} onClose={close} title={label} scroll={false}>
        {(choices?.length ?? 0) > 8 && (
          <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
            <Input value={search} onChangeText={setSearch} placeholder="Search" autoCorrect={false} accessibilityLabel={`Search ${label}`} />
          </View>
        )}
        <FlatList
          data={options}
          keyExtractor={(choice) => String(choice?.value ?? "none")}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
          ListEmptyComponent={<Txt color="muted" center style={{ padding: 28 }}>{choices ? "Nothing to choose from yet." : "Loading…"}</Txt>}
          renderItem={({ item }) => {
            const isSelected = item ? item.value === selected?.value : !selected;
            const disabled = item ? isDisabled?.(item) : false;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected, disabled }}
                disabled={disabled}
                onPress={() => {
                  tap();
                  onChange(item?.value ?? null);
                  close();
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: isSelected ? colors.tint : "transparent", opacity: disabled ? 0.45 : 1 }}
              >
                <View style={{ flex: 1 }}>
                  <Txt weight={isSelected ? "semibold" : "regular"} color={isSelected ? "tintText" : "text"}>{item?.label ?? emptyLabel ?? "None"}</Txt>
                  {item?.detail && <Txt size={13} color="muted">{item.detail}</Txt>}
                </View>
                {isSelected && <Ionicons name="checkmark" size={20} color={colors.tintText} />}
              </Pressable>
            );
          }}
        />
      </Sheet>
    </>
  );
}

function dayOf(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

function Calendar({ value, max, onPick }: { value: string; max?: string; onPick: (value: string) => void }) {
  const { colors } = useTheme();
  const [month, setMonth] = useState(() => {
    const start = dayOf(value) ?? new Date();
    return new Date(start.getFullYear(), start.getMonth(), 1);
  });
  const [pickingYear, setPickingYear] = useState(false);
  const year = month.getFullYear();
  const today = localDateKey();
  const days = new Date(year, month.getMonth() + 1, 0).getDate();
  const cells = [...Array<null>(month.getDay()).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)];
  const move = (months: number) => setMonth(new Date(year, month.getMonth() + months, 1));

  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <IconButton icon="chevron-back" label={pickingYear ? "Earlier years" : "Previous month"} onPress={() => move(pickingYear ? -144 : -1)} />
        <Pressable accessibilityRole="button" accessibilityLabel={`${LONG_MONTHS[month.getMonth()]} ${year}. Choose another year`} onPress={() => setPickingYear(!pickingYear)} style={{ flex: 1, minHeight: 44, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" }}>
          <Txt size={16} weight="semibold">{LONG_MONTHS[month.getMonth()]} {year}</Txt>
          <Ionicons name={pickingYear ? "chevron-up" : "chevron-down"} size={16} color={colors.muted} />
        </Pressable>
        <IconButton icon="chevron-forward" label={pickingYear ? "Later years" : "Next month"} onPress={() => move(pickingYear ? 144 : 1)} />
      </View>
      {pickingYear ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", paddingVertical: 8 }}>
          {Array.from({ length: 12 }, (_, index) => year - 7 + index).map((item) => (
            <Pressable key={item} accessibilityRole="button" onPress={() => { setMonth(new Date(item, month.getMonth(), 1)); setPickingYear(false); }} style={{ width: "33.33%", minHeight: 52, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: item === year ? colors.tint : "transparent" }}>
              <Txt size={16} weight={item === year ? "semibold" : "regular"} color={item === year ? "tintText" : "text"}>{item}</Txt>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {WEEKDAYS.map((day) => (
            <View key={day} style={{ width: "14.28%", paddingVertical: 8 }}>
              <Txt size={12} color="muted" center>{day}</Txt>
            </View>
          ))}
          {cells.map((day, index) => {
            if (day === null) return <View key={`empty-${index}`} style={{ width: "14.28%", height: 46 }} />;
            const key = localDateKey(new Date(year, month.getMonth(), day));
            const selected = key === value.slice(0, 10);
            const disabled = Boolean(max && key > max);
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={`${day} ${LONG_MONTHS[month.getMonth()]} ${year}`}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => {
                  tap();
                  onPick(key);
                }}
                style={{ width: "14.28%", height: 46, alignItems: "center", justifyContent: "center" }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: selected ? colors.primary : "transparent", borderWidth: key === today && !selected ? 1 : 0, borderColor: colors.primary, opacity: disabled ? 0.3 : 1 }}>
                  <Txt size={15} weight={selected || key === today ? "semibold" : "regular"} color={selected ? "onPrimary" : "text"}>{day}</Txt>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** A day as YYYY-MM-DD, chosen in the app's own calendar. */
export function DateInput({ label, value, onChange, max, required }: { label: string; value: string; onChange: (value: string) => void; max?: string; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const date = dayOf(value);
  const today = localDateKey();
  const text = date ? (value.slice(0, 10) === today ? "Today" : `${date.getDate()} ${LONG_MONTHS[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`) : "";
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <>
      <PickerBox label={label} text={text} placeholder="Choose a day" icon="calendar-outline" onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={label} scroll={false}>
        <Calendar value={value} max={max} onPick={pick} />
        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20 }}>
          {!required && Boolean(value) && <Button label="Clear" kind="secondary" onPress={() => pick("")} style={{ flex: 1 }} />}
          <Button label="Today" kind="secondary" onPress={() => pick(today)} style={{ flex: 1 }} />
        </View>
      </Sheet>
    </>
  );
}

/** Keeps what is typed as HH:MM, and leaves out times that do not exist. */
export function TimeInput({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const [text, setText] = useState(value);
  return (
    <Input
      value={text}
      accessibilityLabel={label}
      placeholder="HH:MM"
      keyboardType="number-pad"
      maxLength={5}
      onChangeText={(next) => {
        const digits = next.replace(/\D/g, "").slice(0, 4);
        const formatted = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
        setText(formatted);
        if (!formatted) onChange("");
        else if (/^([01]\d|2[0-3]):[0-5]\d$/.test(formatted)) onChange(formatted);
      }}
      onBlur={() => setText(value)}
    />
  );
}
