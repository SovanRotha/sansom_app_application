import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { DateInput, SelectField, TimeInput } from "@/components/pickers";
import { useToast } from "@/components/toast";
import { Banner, Button, Empty, FieldLabel, Input, Loading, Screen, tap, ToggleRow } from "@/components/ui";
import { errorMessage, getStorageUrl, type GoalContribution } from "@/lib/api";
import type { UploadFile } from "@/lib/api/client";
import { parseAmount, typedAmount } from "@/lib/amount";
import { confirm } from "@/lib/confirm";
import { fromLocalInput, localDateKey, toLocalInput } from "@/lib/dates";
import { pickImage } from "@/lib/pick-image";
import { refreshQueries, useQuery } from "@/lib/query";
import { useRecordOptions } from "@/lib/record-options";
import { recordResources, type RecordResource, type RecordRow, type ResourceField } from "@/lib/records";
import { goBack } from "@/lib/go-back";
import { useUser } from "@/lib/session";
import { useTheme } from "@/lib/theme";

const swatches = ["#f97316", "#ef4444", "#ec4899", "#a855f7", "#6366f1", "#0ea5e9", "#14b8a6", "#22c55e", "#eab308", "#64748b"];
type Values = Record<string, string | number | boolean | null>;

function startValues(fields: ResourceField[], row?: RecordRow): Values {
  return Object.fromEntries(
    fields.map((field): [string, Values[string]] => {
      const saved = row?.[field.name];
      if (field.type === "boolean") return [field.name, row ? Boolean(saved) : Boolean(field.defaultValue)];
      if (!row) return [field.name, field.defaultValueFactory?.() ?? field.defaultValue ?? ""];
      if (saved === null || saved === undefined) return [field.name, ""];
      if (field.type === "date") return [field.name, String(saved).slice(0, 10)];
      if (field.type === "datetime-local") return [field.name, toLocalInput(String(saved))];
      if (field.type === "number" && !field.optionsLoader) return [field.name, String(Number(saved))];
      return [field.name, typeof saved === "number" ? saved : String(saved)];
    }),
  );
}

export default function RecordFormScreen() {
  const { resource, id } = useLocalSearchParams<{ resource: string; id?: string }>();
  const definition = recordResources[resource];
  if (!definition) {
    return (
      <Screen title="Not found" closes>
        <Empty icon="help" title="Nothing here" text="This page does not exist." />
      </Screen>
    );
  }
  return id ? <EditForm resource={resource} definition={definition} id={Number(id)} /> : <RecordForm resource={resource} definition={definition} />;
}

function EditForm({ resource, definition, id }: { resource: string; definition: RecordResource; id: number }) {
  const { data, error, reload } = useQuery<RecordRow[]>(definition.key, definition.list);
  // Keeps the record as it was opened, so a refresh cannot undo what is typed.
  const [opened, setOpened] = useState<RecordRow>();
  const row = opened ?? data?.find((item) => item.id === id);
  if (row && !opened) setOpened(row);
  if (row) return <RecordForm resource={resource} definition={definition} row={row} />;
  return (
    <Screen title={`Edit ${definition.one}`} closes>
      {error ? <Banner text={error} action={{ label: "Try again", onPress: () => void reload() }} /> : data ? <Empty icon="help" title="Not found" text="This record was deleted." /> : <Loading />}
    </Screen>
  );
}

function RecordForm({ resource, definition, row }: { resource: string; definition: RecordResource; row?: RecordRow }) {
  const { fields } = definition;
  const { colors } = useTheme();
  const user = useUser();
  const toast = useToast();
  const options = useRecordOptions(resource);
  const [values, setValues] = useState(() => startValues(fields, row));
  const [image, setImage] = useState<UploadFile | null>(null);
  const [savedImage, setSavedImage] = useState<string | null>(() => (row?.logo as string | null | undefined) ?? null);
  /** Set when the record was made but its image was not, so saving again does not make a second one. */
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isGoalMoney = resource === "transactions" && Boolean(row?.goal_contribution as GoalContribution | null | undefined);
  const editing = Boolean(row);

  const set = (name: string, value: Values[string]) => setValues((current) => ({ ...current, [name]: value }));
  const isShown = ({ showWhen }: ResourceField) => !showWhen || values[showWhen.field] === showWhen.value;
  const shown = fields.filter((field) => !field.hideInForm && !(editing ? field.hideOnEdit : field.hideOnCreate) && isShown(field));

  function buildInput(): Record<string, unknown> | null {
    const input: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.hideInForm || field.type === "image" || (editing && field.hideOnEdit)) continue;
      if (!shown.includes(field)) {
        input[field.name] = field.type === "boolean" ? false : field.defaultValueFactory ? field.defaultValueFactory() : (field.defaultValue ?? null);
        continue;
      }
      const value = values[field.name];
      if (field.type === "boolean") {
        input[field.name] = value === true;
        continue;
      }
      const text = String(value ?? "").trim();
      if (!text) {
        if (field.required) {
          setError(`Fill in “${field.label}”.`);
          return null;
        }
        input[field.name] = null;
      } else if (field.type === "number") {
        const number = parseAmount(text);
        if (!Number.isFinite(number)) {
          setError(`“${field.label}” must be a number.`);
          return null;
        }
        input[field.name] = number;
      } else {
        input[field.name] = field.type === "datetime-local" ? fromLocalInput(text) : text;
      }
    }
    if (definition.ownerScoped) input.user_id = user.id;
    return input;
  }

  async function save() {
    const input = buildInput();
    if (!input) return;
    setBusy(true);
    setError(null);
    let id = row?.id ?? createdId;
    try {
      if (id !== null) {
        await definition.update(id, input);
      } else {
        id = (await definition.create(input)).id;
        if (image) setCreatedId(id);
      }
      if (image && definition.uploadImage) {
        try {
          await definition.uploadImage(id, image);
        } catch (caught) {
          refreshQueries();
          setError(`Saved, but the image could not be uploaded. ${errorMessage(caught)}`);
          setBusy(false);
          return;
        }
      }
      refreshQueries();
      goBack();
      toast({ text: editing ? "Changes saved" : `${definition.one.charAt(0).toUpperCase()}${definition.one.slice(1)} added` });
    } catch (caught) {
      setError(errorMessage(caught, "Unable to save this record."));
      setBusy(false);
    }
  }

  function remove() {
    if (!row) return;
    const message = resource === "accounts" ? "All of its transactions are deleted too." : "This cannot be undone.";
    confirm(`Delete this ${definition.one}?`, message, "Delete", () => {
      setBusy(true);
      setError(null);
      definition
        .remove(row.id)
        .then(() => {
          refreshQueries();
          // An account also has a page of its own, which is gone now.
          if (resource === "accounts") router.dismissTo("/accounts");
          else goBack();
          toast({ text: "Deleted" });
        })
        .catch((caught: unknown) => {
          setError(errorMessage(caught, "Unable to delete this record."));
          setBusy(false);
        });
    });
  }

  function removeImage() {
    if (image) {
      setImage(null);
      return;
    }
    if (!row || !definition.removeImage) return;
    confirm("Remove this image?", "The record itself stays.", "Remove", () => {
      definition.removeImage!(row.id)
        .then(() => {
          setSavedImage(null);
          refreshQueries();
        })
        .catch((caught: unknown) => setError(errorMessage(caught)));
    });
  }

  function control(field: ResourceField) {
    const value = values[field.name];
    const text = String(value ?? "");
    if (field.type === "image") {
      const uri = image?.uri ?? getStorageUrl(savedImage);
      return (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {uri && <Image source={uri} style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: colors.sunken }} />}
          <Button label={uri ? "Change" : "Choose image"} icon="image-outline" kind="secondary" onPress={() => void pickImage("library", true).then((file) => file && setImage(file)).catch((caught: Error) => setError(caught.message))} style={{ flex: 1 }} />
          {uri && <Button label="Remove" kind="quiet" onPress={removeImage} />}
        </View>
      );
    }
    if (field.optionsLoader) {
      return (
        <SelectField
          label={field.label}
          value={value as string | number | null}
          choices={options.data?.[field.name]}
          required={field.required}
          emptyLabel={field.emptyLabel}
          onChange={(next) => set(field.name, next ?? "")}
        />
      );
    }
    if (field.type === "date") return <DateInput label={field.label} value={text} required={field.required} onChange={(next) => set(field.name, next)} />;
    if (field.type === "datetime-local") {
      const day = text.slice(0, 10);
      return (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 3 }}>
            <DateInput label={field.label} value={day} required={field.required} onChange={(next) => set(field.name, next && text.slice(11) ? `${next}T${text.slice(11)}` : next)} />
          </View>
          <View style={{ flex: 2 }}>
            <TimeInput label="Time, optional" value={text.slice(11)} onChange={(time) => set(field.name, time ? `${day || localDateKey()}T${time}` : day)} />
          </View>
        </View>
      );
    }
    if (field.type === "color") {
      const all = text && !swatches.includes(text.toLowerCase()) ? [text, ...swatches] : swatches;
      return (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {all.map((color) => {
            const selected = color.toLowerCase() === text.toLowerCase();
            return (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={`Colour ${color}`}
                accessibilityState={{ selected }}
                onPress={() => {
                  tap();
                  set(field.name, color);
                }}
                style={{ width: 42, height: 42, borderRadius: 21, borderWidth: 3, borderColor: selected ? colors.text : "transparent", padding: 3 }}
              >
                <View style={{ flex: 1, borderRadius: 18, backgroundColor: color }} />
              </Pressable>
            );
          })}
        </View>
      );
    }
    return (
      <Input
        value={text}
        accessibilityLabel={field.label}
        onChangeText={(next) => set(field.name, field.type === "number" ? (typedAmount(text, next) ?? text) : next)}
        placeholder={field.placeholder}
        multiline={field.type === "textarea"}
        keyboardType={field.type === "number" ? "decimal-pad" : undefined}
      />
    );
  }

  if (isGoalMoney) {
    return (
      <Screen title="Saved to a goal" closes>
        <Banner tone="info" text="This money was saved to a goal. Change or delete it in Goal deposits, so the goal and the account stay equal." action={{ label: "Open goal deposits", onPress: () => router.replace({ pathname: "/records/[resource]", params: { resource: "contributions" } }) }} />
      </Screen>
    );
  }

  const switches = shown.filter((field) => field.type === "boolean");
  return (
    <Screen
      title={`${editing ? "Edit" : "Add"} ${definition.one}`}
      closes
      footer={
        <View style={{ gap: 10 }}>
          {error && <Banner text={error} />}
          <Button label={editing ? "Save changes" : `Add ${definition.one}`} busy={busy} onPress={() => void save()} />
        </View>
      }
    >
      {options.error && <Banner text={options.error} action={{ label: "Try again", onPress: () => void options.reload() }} />}
      {shown
        .filter((field) => field.type !== "boolean")
        .map((field) => (
          <FieldLabel key={field.name} label={field.label} required={field.required} hint={field.hint}>
            {control(field)}
          </FieldLabel>
        ))}
      {switches.length > 0 && (
        <View>
          {switches.map((field, index) => (
            <ToggleRow key={field.name} first={index === 0} label={field.label} value={values[field.name] === true} onChange={(next) => set(field.name, next)} />
          ))}
        </View>
      )}
      {editing && <Button label={`Delete ${definition.one}`} icon="trash-outline" kind="danger" disabled={busy} onPress={remove} />}
    </Screen>
  );
}
